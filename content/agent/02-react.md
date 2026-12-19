---
title: 感知-思考-行动循环（ReAct）
---
# 感知-思考-行动循环（ReAct）

上一章说 Agent 的核心是一个循环。那么大模型具体怎样“思考”和“行动”呢？最经典的做法叫 **ReAct**（Reasoning + Acting，推理 + 行动），由研究者在 2022 年提出。

## ReAct 的格式

ReAct 让模型交替输出三种内容：

- **Thought（思考）**：分析现状，决定下一步做什么；
- **Action（行动）**：调用一个工具，写明工具名和参数；
- **Observation（观察）**：工具返回的结果。这一行不是模型写的，而是程序执行工具后填进去的。

如此循环，直到模型认为信息足够，输出 **Final Answer（最终答案）**。一个完整的过程看起来是这样的：

```text
问题：东方明珠所在的城市，今天适合户外跑步吗？

Thought: 我需要先知道东方明珠在哪个城市。
Action: search[东方明珠 所在城市]
Observation: 东方明珠位于上海市。

Thought: 在上海。接下来查上海今天的天气。
Action: weather[上海]
Observation: 小雨，18℃，空气质量良。

Thought: 下雨不太适合户外跑步，可以建议室内运动。
Final Answer: 东方明珠在上海，今天上海有小雨，不太适合户外跑步，建议改在室内运动。
```

和直接回答相比，ReAct 有两个好处：

1. **用工具获取真实信息**，而不是凭记忆编造；
2. **思考过程写在明处**，模型可以根据观察到的结果调整计划，开发者也能看懂它为什么这样做。

## 用程序实现 ReAct 循环

ReAct 循环的程序其实很短：

1. 把问题和目前的过程记录发给模型；
2. 从模型的输出中**解析**出 Action；
3. 执行对应的工具，把结果作为 Observation 追加到记录中；
4. 重复，直到模型输出 Final Answer 或达到最大步数。

下面用一个“假的大模型”演示。`fake_llm` 用简单规则代替真实模型：根据记录里已有的观察结果，决定下一步写什么。真实场景中，这些 Thought 和 Action 都是大模型生成的文字。

```python try
import re

# ---------- 工具 ----------
KNOWLEDGE = {"东方明珠": "东方明珠位于上海市。", "故宫": "故宫位于北京市。"}
WEATHER = {"上海": "小雨，18℃，空气质量良。", "北京": "晴，22℃，空气质量优。"}


def search(query):
    for key, value in KNOWLEDGE.items():
        if key in query:
            return value
    return "没有找到相关信息。"


def weather(city):
    return WEATHER.get(city, f"没有 {city} 的天气数据。")


TOOLS = {"search": search, "weather": weather}


# ---------- 假的大模型：用规则模拟它的输出 ----------
def fake_llm(transcript):
    if "Observation" not in transcript:
        return "Thought: 我需要先知道东方明珠在哪个城市。\nAction: search[东方明珠 所在城市]"
    if "天气" not in transcript and "上海" in transcript:
        return "Thought: 在上海。接下来查上海今天的天气。\nAction: weather[上海]"
    if "雨" in transcript:
        return "Thought: 下雨不适合户外跑步。\nFinal Answer: 东方明珠在上海，今天有小雨，建议改为室内运动。"
    return "Final Answer: 抱歉，我无法回答。"


# ---------- ReAct 循环 ----------
def react(question, max_steps=5):
    transcript = f"问题：{question}\n"
    for step in range(max_steps):
        output = fake_llm(transcript)
        transcript += output + "\n"
        if "Final Answer:" in output:
            print(transcript)
            return output.split("Final Answer:")[1].strip()
        match = re.search(r"Action: (\w+)\[(.*)\]", output)      # 解析工具名和参数
        name, arg = match.group(1), match.group(2)
        observation = TOOLS[name](arg)
        transcript += f"Observation: {observation}\n"
    return "超过最大步数，任务未完成。"


answer = react("东方明珠所在的城市，今天适合户外跑步吗？")
print("最终答案：", answer)
```

注意 `transcript` 越来越长：每一轮都把**完整的记录**发给模型，模型才知道自己之前做了什么。这就是 Agent 的“短期记忆”（第 4 章）。

## 必须处理的意外

真实的大模型并不总是按格式输出，工具也会出错。一个可靠的 ReAct 循环至少要处理下面几种情况：

```python try
import re

TOOLS = {"calc": lambda expr: str(sum(int(x) for x in expr.split("+")))}


def run_step(output):
    """执行模型的一步输出，返回要追加的 Observation"""
    match = re.search(r"Action: (\w+)\[(.*)\]", output)
    if not match:
        return "格式错误：请按 Action: 工具名[参数] 的格式输出。"
    name, arg = match.groups()
    if name not in TOOLS:
        return f"没有名为 {name} 的工具，可用的工具有：{list(TOOLS)}。"
    try:
        return TOOLS[name](arg)
    except Exception as e:
        return f"工具出错：{type(e).__name__}: {e}"


cases = [
    "Thought: 算一下。\nAction: calc[12+30]",          # 正常
    "Thought: 我直接用计算器吧。calc 12+30",             # 格式不对
    "Thought: 查一下。\nAction: google[AI_Academy]",          # 工具不存在
    "Thought: 算一下。\nAction: calc[十二+30]",         # 工具执行出错
]
for output in cases:
    print(f"{output.splitlines()[-1]}  →  {run_step(output)}")
```

要点是：**出错时不要让程序崩溃，而是把错误信息作为 Observation 告诉模型**。大模型看到“没有名为 google 的工具，可用的工具有……”，下一步通常就能自己纠正。此外，一定要设置**最大步数**：模型可能陷入反复调用同一个工具的死循环，没有上限就会无休止地消耗时间和费用。

## ReAct 与思维链

上一关讲过**思维链**（Chain of Thought）：让模型先写推理过程再给答案。ReAct 可以看作“思维链 + 工具”：

| | 思维链 | ReAct |
| --- | --- | --- |
| 信息来源 | 只靠模型自己的知识 | 可以调用工具获取外部信息 |
| 能否纠错 | 推理一开始出错，就会一路错下去 | 可以根据观察到的结果调整 |
| 适合 | 数学推理、逻辑题 | 需要查资料、操作外部系统的任务 |

现在很多模型 API 直接支持“工具调用”，不再需要用正则表达式解析 `Action: 工具名[参数]` 这样的文字（下一章介绍），但“思考 → 行动 → 观察”的循环思想没有变。

## 小结

- **ReAct** 让模型交替输出 Thought（思考）和 Action（行动），程序执行工具后追加 Observation（观察），直到给出 Final Answer。
- 实现：循环调用模型 → 解析 Action → 执行工具 → 追加观察；每次都发送完整记录。
- 必须处理格式错误、工具不存在、工具出错等情况，并**把错误信息反馈给模型**；必须设置**最大步数**。
- ReAct = 思维链 + 工具：能获取外部信息，并能根据结果调整计划。

## 扩展阅读

- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629)（英文）：ReAct 的原始论文，展示交替“思考—行动—观察”如何比单纯思维链更准确、更少编造。
- [通过思考-行动-观察循环理解 AI 智能体（Hugging Face Agents 课程）](https://huggingface.co/learn/agents-course/zh-CN/unit1/agent-steps-and-structure)：用一个查天气的例子走完一轮 Thought、Action、Observation 循环，和本章代码思路一致。
- [思维机制：内部推理与 ReAct 方法（Hugging Face Agents 课程）](https://huggingface.co/learn/agents-course/zh-CN/unit1/thoughts)：解释 Agent 的“思考”步骤在做什么，并对比思维链与 ReAct 的区别。
- [ReAct 框架（Prompt Engineering Guide）](https://www.promptingguide.ai/zh/techniques/react)：中文讲解 ReAct 提示的格式，并附有论文里问答任务的完整轨迹示例。
