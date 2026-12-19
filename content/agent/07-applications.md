---
title: 典型应用
---
# 典型应用

前面几章介绍了 Agent 的各个部件。这一章看看它们组合起来能做什么，以及在什么情况下值得用 Agent。

## 常见的 Agent 应用

| 应用 | Agent 做什么 | 主要工具 | 难点 |
| --- | --- | --- | --- |
| **编程助手** | 读代码、改代码、运行测试、修 bug，直到测试通过 | 读写文件、终端命令、代码搜索 | 理解大型项目；改动不能破坏已有功能 |
| **深度调研** | 拆分问题、多轮搜索、阅读网页、汇总成带引用的报告 | 搜索引擎、网页读取 | 信息来源的可靠性；引用要准确 |
| **数据分析** | 理解问题、写代码查询和统计、画图、解释结论 | 代码执行、数据库查询 | 理解数据含义；结论要有依据 |
| **电脑/浏览器操作** | 像人一样看屏幕、点按钮、填表单 | 截图、鼠标键盘操作 | 速度慢；界面变化；误操作的风险 |
| **智能客服** | 查询订单、处理退换货、转人工 | 业务系统接口 | 权限控制；不能乱承诺 |
| **办公自动化** | 整理邮件、安排会议、生成周报 | 邮箱、日历、文档 | 涉及隐私；发送前要确认 |
| **科研助手** | 查文献、设计和运行实验、分析结果 | 文献库、实验代码 | 结果要可复现；不能编造数据 |

其中**编程助手**是目前最成熟的 Agent 应用之一。原因很简单：代码能不能用，**运行测试就知道**。有了客观的反馈，Agent 就能自己发现错误、自己修改（第 5 章的反思）。反过来，结果难以自动验证的任务（比如“写一份有说服力的方案”），Agent 的效果就不太稳定，更需要人来把关。

## 一个迷你数据分析 Agent

下面把前面几章的部件组装起来：工具、工具调用、ReAct 循环。用户用自然语言提问，“模型”选择工具和参数，程序执行，再由“模型”组织回答。“模型”仍然用规则代替：

```python try
import json

scores = [
    {"name": "小明", "class": "1班", "math": 92, "python": 85},
    {"name": "小红", "class": "1班", "math": 78, "python": 95},
    {"name": "小刚", "class": "2班", "math": 65, "python": 72},
    {"name": "小丽", "class": "2班", "math": 88, "python": 91},
    {"name": "小强", "class": "2班", "math": 95, "python": 60},
]


# ---------- 工具 ----------
def average(subject: str, by: str = "") -> dict:
    groups = {}
    for row in scores:
        groups.setdefault(row[by] if by else "全体", []).append(row[subject])
    return {k: round(sum(v) / len(v), 1) for k, v in groups.items()}


def top(subject: str, n: int = 1) -> list:
    rows = sorted(scores, key=lambda r: -r[subject])[:n]
    return [(r["name"], r[subject]) for r in rows]


TOOLS = {"average": average, "top": top}


# ---------- 假的大模型：决定调用什么工具，以及怎么回答 ----------
def fake_llm(question, observation=None):
    subject = "math" if "数学" in question else "python"
    if observation is None:
        if "最高" in question:
            return {"tool": "top", "arguments": {"subject": subject}}
        return {"tool": "average", "arguments": {"subject": subject, "by": "class" if "班" in question else ""}}
    if isinstance(observation, dict):
        text = "、".join(f"{k} {v} 分" for k, v in observation.items())
    else:
        text = "、".join(f"{name}（{score} 分）" for name, score in observation)
    return {"answer": f"根据成绩表：{text}。"}


def agent(question):
    print("用户：", question)
    call = fake_llm(question)
    print("  模型请求调用：", json.dumps(call, ensure_ascii=False))
    observation = TOOLS[call["tool"]](**call["arguments"])
    print("  工具返回：", observation)
    print("  回答：", fake_llm(question, observation)["answer"], "\n")


agent("各班数学平均分是多少？")
agent("Python 成绩最高的是谁？")
agent("全体同学的 Python 平均分？")
```

真实的数据分析 Agent 通常不预先定义 `average`、`top` 这样的专用工具，而是只给一个“**执行 Python 代码**”的工具，让模型自己写 Pandas 代码。这样更灵活，但也必须在**沙箱**中执行，防止代码破坏系统（第 8 章）。

## Agent 的成本

Agent 往往要执行几十步，每一步都要把**完整的历史**发给模型。所以步数越多，每一步发送的内容越长，总消耗增长得比步数快得多。下面做一个估算（价格是假设的，只为说明增长规律）：

```python try
system_prompt = 2000        # 系统提示词 + 工具说明书（token）
per_step = 800              # 每一步新增的思考、工具调用和工具结果（token）
price_in, price_out = 2, 8  # 假设：每百万输入 token 2 元，每百万输出 token 8 元
output_per_step = 200

for steps in [5, 20, 50]:
    total_in = sum(system_prompt + per_step * i for i in range(steps))   # 第 i 步要发送前面全部内容
    total_out = output_per_step * steps
    cost = total_in / 1e6 * price_in + total_out / 1e6 * price_out
    print(f"{steps:>2} 步：输入共 {total_in:>9,} token，约 {cost:.2f} 元")
```

步数是 10 倍（5 → 50），输入的 token 数却增长了 60 倍。这就是为什么第 4 章的摘要压缩、精简工具结果很重要。很多模型服务还提供**提示缓存**：重复发送的相同开头部分按更低的价格计费。

## 什么时候用 Agent

在决定做一个 Agent 之前，可以问自己几个问题：

1. **步骤能事先确定吗？** 能的话，用工作流（第 1 章）更便宜、更可靠。
2. **结果能验证吗？** 有测试、有标准答案、有人审核，Agent 才能发挥作用；否则很难知道它做得对不对。
3. **出错的代价是什么？** 出错能撤销、损失小，可以多给自主权；出错代价大，要加人工确认。
4. **值得这个成本吗？** Agent 的花费和耗时可能是一次普通调用的几十倍。

一个务实的路径是：**先用一次模型调用试试 → 不够再加检索或固定的工作流 → 仍然不够，才上 Agent。**

## 小结

- 典型应用：编程助手、深度调研、数据分析、电脑操作、客服、办公自动化、科研助手。
- 结果能被**客观验证**的任务（如编程，运行测试即可）最适合 Agent。
- 数据分析 Agent 常常只用一个“执行代码”的工具，代码必须在沙箱中运行。
- 每一步都要发送完整历史，Agent 的成本随步数**加速增长**；摘要压缩、精简工具结果、提示缓存可以降低成本。
- 先试简单方案；步骤不固定、结果可验证、出错可控、值得成本时，再用 Agent。

## 扩展阅读

- [SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793)（英文）：编程 Agent 的代表工作，说明为 Agent 设计好用的命令和界面对修 bug 成功率影响很大。
- [Introducing deep research（OpenAI）](https://openai.com/index/introducing-deep-research/)（英文）：深度调研 Agent 的官方介绍，讲它如何多轮搜索、阅读网页并生成带引用的报告。
- [计算机使用工具（Claude 文档）](https://platform.claude.com/docs/zh-CN/agents-and-tools/tool-use/computer-use-tool)：官方中文文档，介绍 Agent 如何通过截图和鼠标键盘操作电脑，以及相应的安全注意事项。
- [提示缓存（Claude 文档）](https://platform.claude.com/docs/zh-CN/build-with-claude/prompt-caching)：讲提示缓存如何复用重复的前缀以降低费用和延迟，对应本章“Agent 的成本”一节。
- [AI Agents That Matter](https://arxiv.org/abs/2407.01502)（英文）：指出评价 Agent 不能只看准确率还要看成本，并提醒简单方案常常就够用。
