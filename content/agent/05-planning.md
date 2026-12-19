---
title: 规划与多步任务
---
# 规划与多步任务

“修一个拼写错误”一步就能完成；“分析这学期的成绩数据并写一份报告”就需要很多步：找数据、清洗、统计、画图、写结论……步骤之间还有先后顺序，中途也可能出错。

**规划**（planning）就是把大目标拆成可执行的小步骤，安排好顺序，并在执行过程中根据情况调整。

## 两种基本方式

| | 边想边做（ReAct） | 先计划后执行（Plan-and-Execute） |
| --- | --- | --- |
| 做法 | 每一步只决定下一步做什么 | 先列出完整计划，再逐步执行，必要时修改计划 |
| 优点 | 灵活，随时根据观察调整 | 全局清楚，不容易漏步骤、绕远路；可以并行执行 |
| 缺点 | 长任务中容易“走一步看一步”，忘了整体目标 | 计划可能不切实际，需要重新规划 |
| 适合 | 步骤少、不确定性高的任务 | 步骤多、结构清楚的任务 |

实际的 Agent 常常结合两者：先列一个粗略的计划（比如一份 TODO 清单），执行每一步时再用 ReAct 方式处理细节，遇到意外就更新计划。

## 任务分解与依赖

计划不只是一个列表，步骤之间往往有**依赖**：画图之前必须先清洗数据，但“查参考资料”和“清洗数据”互不相干，可以同时进行。把步骤和依赖画出来，就是一张**有向无环图**（DAG）。

Python 标准库的 `graphlib` 可以对依赖关系做**拓扑排序**，算出合法的执行顺序，以及哪些步骤可以并行：

```python try
from graphlib import TopologicalSorter

# 步骤: 它依赖的步骤（由大模型拆解任务后生成，这里直接写出）
plan = {
    "下载成绩数据": [],
    "查找参考资料": [],
    "清洗数据": ["下载成绩数据"],
    "统计各科平均分": ["清洗数据"],
    "画成绩分布图": ["清洗数据"],
    "写分析报告": ["统计各科平均分", "画成绩分布图", "查找参考资料"],
}

sorter = TopologicalSorter(plan)
sorter.prepare()
round_no = 1
while sorter.is_active():
    ready = list(sorter.get_ready())          # 依赖都已完成、现在可以做的步骤
    print(f"第 {round_no} 轮（可并行）：{ready}")
    sorter.done(*ready)
    round_no += 1
```

6 个步骤只需要 4 轮。多 Agent 系统（下一章）可以把同一轮的步骤分给不同的 Agent 同时做。如果大模型生成的计划里出现了循环依赖（A 等 B、B 又等 A），`graphlib` 会报错，程序就能发现计划有问题，要求模型重新规划。

## 执行、检查与重新规划

计划很少能一次成功：网络超时、文件不存在、数据格式和预想的不同……一个稳健的 Agent 会：

1. **执行**一步，**检查**结果；
2. 失败了先**重试**（适合偶发的错误，比如网络超时）；
3. 重试仍失败，就**重新规划**：换一种方法，或者调整后面的步骤；
4. 实在无法完成，就**停下来报告**，而不是假装完成。

```python try
attempts = {}


def run(step):
    """模拟执行：主数据源第一次网络超时，第二次返回 404"""
    attempts[step] = attempts.get(step, 0) + 1
    if step == "从教务系统下载数据":
        return (False, "网络超时") if attempts[step] == 1 else (False, "404：接口已下线")
    return True, "完成"


def replan(failed_step, error):
    """重新规划（真实 Agent 中由大模型根据错误信息决定）"""
    if "404" in error and failed_step == "从教务系统下载数据":
        return ["读取老师邮件附件中的成绩表"]
    return None


plan = ["从教务系统下载数据", "清洗数据", "统计平均分", "写报告"]
max_retries = 1
while plan:
    step = plan.pop(0)
    for attempt in range(1 + max_retries):
        ok, info = run(step)
        print(f"{'✓' if ok else '✗'} {step}：{info}")
        if ok:
            break
    else:                                         # 重试用完仍失败
        alternative = replan(step, info)
        if alternative is None:
            print("无法完成，停止并向用户报告。")
            break
        print(f"  ↳ 重新规划：改为 {alternative}")
        plan = alternative + plan
```

注意这里区分了两种错误：“网络超时”可能是偶然的，值得重试；“接口已下线”重试多少次都没用，应该换方法。把**具体的错误信息**交给大模型，它才能做出正确的判断。

## 反思：从失败中改进

还有一种重要的技巧叫**反思**（reflection）：让 Agent 检查自己的结果，找出问题，再改进。编程 Agent 就是这样工作的：写代码 → 运行测试 → 读报错 → 修改代码 → 再运行，直到测试通过。

测试结果是非常好的反馈：**客观、具体，能被程序自动检查**。下面模拟这个过程，“模型”的三次尝试是预先写好的，每次看到上一次的报错后做出修改：

```python try
tests = [("level", True), ("Abba", True), ("hello", False), ("A man, a plan, a canal: Panama", True)]

attempts = [
    "def is_palindrome(s):\n    return s == s[::-1]",
    "def is_palindrome(s):\n    s = s.lower()\n    return s == s[::-1]",
    "def is_palindrome(s):\n    s = [c.lower() for c in s if c.isalnum()]\n    return s == s[::-1]",
]


def run_tests(code):
    scope = {}
    exec(code, scope)
    for arg, expected in tests:
        got = scope["is_palindrome"](arg)
        if got != expected:
            return f"is_palindrome({arg!r}) 应为 {expected}，实际为 {got}"
    return None


for i, code in enumerate(attempts, 1):
    error = run_tests(code)
    print(f"第 {i} 次尝试：{'全部通过 ✓' if error is None else '失败 → ' + error}")
    if error is None:
        print(code)
        break
    # 真实 Agent：把 error 发给大模型，它据此生成下一版代码
```

这正是本站编程挑战“提交测试”的工作方式：你写代码、看报错、再修改。Agent 做的是同样的事，只是由大模型来读报错、改代码。

## 规划的常见问题

- **计划过于理想**：没有考虑数据缺失、权限不足等情况。对策是执行中不断检查、及时调整。
- **偏离目标**：执行了很多步之后，忘记了最初要做什么，或者在一个小问题上反复打转。对策是把目标和计划写下来，定期对照；设置步数和时间上限。
- **假装完成**：遇到困难时，生成一个“看起来完成了”的结果，例如把测试改成永远通过。对策是用客观的方法验证结果，并要求 Agent 如实报告没完成的部分。

## 小结

- **规划**：把目标拆成步骤、安排顺序，执行中根据情况调整。
- **边想边做**（ReAct）灵活；**先计划后执行**全局清楚、可并行，实际中常结合使用。
- 步骤之间的依赖构成 **DAG**，拓扑排序给出执行顺序和可并行的步骤。
- 执行后要检查：偶发错误可重试，确定性错误要**重新规划**，无法完成要如实报告。
- **反思**：根据客观反馈（如测试结果）改进，是编程 Agent 的核心工作方式。

## 扩展阅读

- [Plan-and-Execute Agents（LangChain 博客）](https://www.langchain.com/blog/planning-agents)（英文）：介绍“先计划后执行”的几种 Agent 架构，以及它和 ReAct 相比在速度、成本上的优势。
- [Plan-and-Solve Prompting](https://arxiv.org/abs/2305.04091)（英文）：让模型先制定计划再逐步求解的论文，说明先规划能减少漏步骤和计算错误。
- [Reflexion: Language Agents with Verbal Reinforcement Learning](https://arxiv.org/abs/2303.11366)（英文）：反思方法的代表论文：Agent 根据失败的反馈写下反思，下一次尝试时改进。
- [Tree of Thoughts: Deliberate Problem Solving with Large Language Models](https://arxiv.org/abs/2305.10601)（英文）：把推理看成树状搜索，模型可以探索多条思路、回溯和比较，是规划的进阶方法。
