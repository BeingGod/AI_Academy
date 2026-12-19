---
title: 记忆
---
# 记忆

上一关讲过：**大模型本身没有记忆**，每次调用都是“从零开始”。Agent 要连续工作几十步、要记住用户的偏好、要从过去的经验中学习，都离不开**记忆**系统。

Agent 的记忆通常分为两类：

| | 短期记忆 | 长期记忆 |
| --- | --- | --- |
| 存在哪里 | 上下文窗口里（发给模型的消息） | 外部存储（数据库、向量库、文件） |
| 内容 | 当前任务的对话、思考、工具结果 | 用户偏好、重要事实、过去的经验 |
| 持续时间 | 当前任务 / 当前对话 | 跨任务、跨对话 |
| 容量 | 受上下文窗口限制 | 几乎不受限，但需要检索 |
| 类比 | 草稿纸 | 笔记本 |

## 短期记忆：上下文窗口

上一章的 ReAct 循环中，每一步都把完整的记录（思考、行动、观察）发给模型，这就是短期记忆。问题是，Agent 运行几十步后，记录会越来越长：

- 超过上下文窗口，模型就看不到了；
- 即使没超过，内容太长也会让模型分心、变慢、变贵。

常见的应对方法：

1. **滑动窗口**：只保留最近的 N 条消息；
2. **摘要压缩**：把较早的内容压缩成一段摘要，保留要点；
3. **精简工具结果**：工具返回的长网页、长日志只保留关键部分。

下面实现“摘要压缩”：当总长度超过预算时，把最早的消息合并进摘要。`summarize` 本应调用大模型来写摘要，这里用“截取每条消息的开头”代替：

```python try
class ShortTermMemory:
    def __init__(self, budget=60):
        self.budget = budget          # 允许的总字数（真实系统按 token 计）
        self.summary = ""
        self.messages = []

    def add(self, role, text):
        self.messages.append((role, text))
        while self.size() > self.budget and len(self.messages) > 2:
            old_role, old_text = self.messages.pop(0)          # 最早的一条
            self.summary += self.summarize(old_role, old_text)

    def summarize(self, role, text):
        return f"{role}:{text[:6]}…；"        # 真实系统中由大模型生成摘要

    def size(self):
        return len(self.summary) + sum(len(t) for _, t in self.messages)

    def context(self):
        lines = [f"[之前的摘要] {self.summary}"] if self.summary else []
        return lines + [f"[{r}] {t}" for r, t in self.messages]


memory = ShortTermMemory()
dialog = [
    ("用户", "我叫小明，是数学系大一学生，想学 Python 数据分析。"),
    ("助手", "好的小明，建议从第 1 关 Python 入门开始。"),
    ("用户", "列表和元组有什么区别？"),
    ("助手", "列表可以修改，元组创建后不能修改。"),
    ("用户", "那我下一步该学什么？"),
]
for role, text in dialog:
    memory.add(role, text)
print("\n".join(memory.context()))
print(f"\n当前占用：{memory.size()} 字（预算 {memory.budget} 字）")
```

注意摘要里只剩下“我叫小明，是…”，“数学系大一”“想学 Python 数据分析”都被截掉了。摘要会**丢失细节**，摘要写得好不好，决定了 Agent 后面能不能做出正确的判断。重要信息（比如用户的目标和约束）应该单独保存，不要随对话一起被压缩掉。

编程 Agent 常用的一个技巧是让 Agent 把计划和进度**写进文件**（如 `TODO.md`、`NOTES.md`），需要时再读回来。文件就是它的“外部草稿纸”，不占用上下文，也不会被压缩丢失。

## 长期记忆：写下来，用时再查

长期记忆存放在外部，跨对话保留。它的工作方式和上一关的 RAG 几乎一样：

- **写入**：从对话中提取值得记住的信息（“用户是数学系大一学生”“用户喜欢简洁的回答”），存入数据库；
- **读取**：新任务开始时，检索和当前任务相关的记忆，放进提示词。

检索时，除了**相关度**，还常常考虑**时间**（越近越可能有用）和**重要性**（“用户对花生过敏”比“用户今天吃了面条”重要得多）。2023 年的“生成式智能体”（Generative Agents）研究就用这三项的加权和来挑选记忆：

```python try
import math
import re
from collections import Counter


def vectorize(text):
    text = re.sub(r"[\s，。、？！]", "", text)
    return Counter(text[i:i + 2] for i in range(len(text) - 1))


def cosine(a, b):
    dot = sum(a[k] * b[k] for k in a)
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


# (几天前, 重要性 1-10, 内容)
memories = [
    (30, 9, "用户对花生过敏，推荐食物时要避开花生"),
    (20, 6, "用户是数学系大一学生，正在学习 Python 数据分析"),
    (12, 3, "用户说今天中午在食堂吃了面条"),
    (2, 4, "用户觉得 Pandas 分组聚合有点难"),
    (1, 2, "用户问了今天上海的天气"),
]


def recall(query, k=2):
    q = vectorize(query)
    scored = []
    for days_ago, importance, text in memories:
        relevance = cosine(q, vectorize(text))       # 相关度 0~1
        recency = 0.95 ** days_ago                   # 越久越小
        score = relevance + 0.5 * recency + 0.05 * importance
        scored.append((round(score, 2), text))
    return sorted(scored, reverse=True)[:k]


for query in ["推荐一些适合学生的午餐食物", "我该怎么继续学习数据分析"]:
    print("任务：", query)
    for score, text in recall(query):
        print(f"   {score:.2f}  {text}")
```

三项的权重需要根据应用调整。把 `0.05 * importance` 这一项删掉再运行试试：“花生过敏”已经是 30 天前的事，会被最近但毫不相关的记忆（比如“问了天气”）挤出前两名，Agent 就可能推荐含花生的食物。

## 记忆的难点

| 问题 | 说明 |
| --- | --- |
| 记什么 | 什么都记会塞满无用信息，记得太少又会遗漏关键事实 |
| 记错了 | 模型从对话中提取的“事实”可能有误，错误的记忆会一直影响后面的回答 |
| 过时 | 用户搬家、换专业后，旧记忆要更新或删除 |
| 被污染 | 网页、文档中的恶意内容可能被写进记忆，长期影响 Agent 的行为 |
| 隐私 | 用户应该能查看、修改、删除 Agent 记住的关于自己的信息 |

## 小结

- **短期记忆**是上下文窗口里的内容，受长度限制，可用滑动窗口、摘要压缩、精简工具结果来控制；摘要会丢失细节，重要信息应单独保存。
- Agent 可以把计划和进度**写进文件**，作为不占上下文的外部草稿纸。
- **长期记忆**存在外部，写入时提取值得记住的信息，读取时按**相关度、时间、重要性**检索，原理与 RAG 相同。
- 记忆的难点：记什么、记错、过时、被污染、隐私。

## 扩展阅读

- [Generative Agents: Interactive Simulacra of Human Behavior](https://arxiv.org/abs/2304.03442)（英文）：“斯坦福小镇”论文，提出按相关度、时间、重要性检索记忆，正是本章长期记忆示例的来源。
- [MemGPT: Towards LLMs as Operating Systems](https://arxiv.org/abs/2310.08560)（英文）：借鉴操作系统的内存分层，让模型自己管理上下文和外部存储，突破上下文窗口限制。
- [Effective context engineering for AI agents（Anthropic）](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents)（英文）：讲长任务中如何压缩上下文、记笔记、精简工具结果，对应本章的短期记忆管理。
- [Memory overview（LangChain 文档）](https://docs.langchain.com/oss/python/concepts/memory)（英文）：框架文档里的记忆概念介绍，区分短期和长期记忆，并说明不同类型记忆的写入与读取方式。
