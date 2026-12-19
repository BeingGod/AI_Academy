---
title: 多 Agent 协作
---
# 多 Agent 协作

一个人很难同时做好产品经理、程序员和测试员；一个 Agent 也是如此：工具太多、职责太杂时，它容易混乱。**多 Agent 系统**（multi-agent system）让多个 Agent 分工合作，每个 Agent 有自己的角色、提示词和工具。

这里的“多个 Agent”通常是**同一个大模型**，只是配了不同的系统提示词和工具，就像同一个演员扮演不同的角色。

## 为什么要多个 Agent

- **专业分工**：每个 Agent 只负责一件事，提示词更聚焦，工具更少，更不容易出错；
- **并行处理**：互不依赖的子任务可以同时进行（上一章的 DAG），缩短总时间；
- **上下文隔离**：每个子 Agent 只看到自己需要的信息，主 Agent 的上下文不会被大量细节塞满；
- **相互检查**：一个 Agent 写，另一个 Agent 审，能发现单个 Agent 发现不了的问题。

## 常见的协作模式

| 模式 | 结构 | 例子 |
| --- | --- | --- |
| **路由** | 先判断任务类型，交给对应的专家 Agent | 客服系统：账单问题、技术问题、投诉分别处理 |
| **流水线** | A 的输出是 B 的输入，依次传递 | 检索 → 写作 → 翻译 → 排版 |
| **主管-工人** | 主管拆分任务、分派给工人，再汇总结果 | 深度调研：主管拆出 5 个子问题，5 个工人并行搜索 |
| **写作-评审** | 一个生成，一个评审并提意见，循环改进 | 写代码 + 代码审查；写文章 + 编辑 |
| **辩论/投票** | 多个 Agent 独立作答或互相辩论，再综合 | 重要判断由多个 Agent 交叉验证 |

## 路由：把任务交给合适的专家

路由是最简单的多 Agent 模式。真实系统中，路由器本身通常也是一次大模型调用（判断任务属于哪一类），这里用关键词代替：

```python try
AGENTS = {
    "Python 助教": {"keywords": ["python", "列表", "函数", "报错", "代码"], "prompt": "你是耐心的 Python 助教……"},
    "数学助教": {"keywords": ["导数", "矩阵", "概率", "梯度"], "prompt": "你是严谨的数学助教……"},
    "学习规划师": {"keywords": ["怎么学", "路线", "下一步", "计划"], "prompt": "你帮学生制定学习计划……"},
}


def route(question):
    q = question.lower()
    scores = {name: sum(k in q for k in a["keywords"]) for name, a in AGENTS.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "通用助手"


for question in ["Python 列表怎么排序？", "梯度为什么指向函数增长最快的方向？",
                 "学完机器学习，下一步怎么学？", "食堂几点关门？"]:
    print(f"{question} → 交给「{route(question)}」")
```

第二个问题被错分给了 Python 助教：它同时包含“函数”和“梯度”，两边各得 1 分，平局时取了排在前面的那个。这正是关键词路由的弱点。真实系统让大模型来判断问题属于哪一类，会准确得多；拿不准时，还可以让路由器反问用户。

## 主管-工人 + 评审

下面模拟一个稍复杂的系统：**主管**把“写一张大模型复习卡片”拆成三个小节，分给**写作者**；**评审员**检查每一节，不合格就打回修改。所有消息都记录在一个**消息日志**里，方便追踪是谁、在什么时候、说了什么。

每个 Agent 的“大脑”都用规则代替，重点看它们之间怎么传递消息：

```python try
log = []


def send(sender, receiver, content):
    log.append((sender, receiver, content))
    print(f"[{sender} → {receiver}] {content}")


class Writer:
    def __init__(self, name):
        self.name = name
        self.drafts = {}

    def write(self, topic, feedback=None):
        draft = {"分词": "把文字切成 token。", "注意力": "每个词根据上下文得到新向量，公式 softmax(QKᵀ/√d)V。",
                 "RAG": "先检索资料，再生成回答。"}[topic]
        if feedback:                                   # 根据评审意见补充例子
            draft += {"分词": "例如 BPE 会把常见片段合并成一个 token。", "注意力": "例如“苹果”在“吃苹果”中偏向水果。",
                      "RAG": "例如先找到测验规则，再据此回答“几题及格”。"}[topic]
        self.drafts[topic] = draft
        send(self.name, "评审员", f"《{topic}》：{draft}")
        return draft


def review(topic, draft):
    """评审员：每一节至少 15 个字，并且要有例子或公式"""
    if len(draft) < 15 or not any(k in draft for k in ["例如", "公式"]):
        return "太简略，请补充一个例子"
    return None


writers = [Writer("写作者 A"), Writer("写作者 B")]
topics = ["分词", "注意力", "RAG"]
card = {}
for i, topic in enumerate(topics):                     # 主管分派任务
    writer = writers[i % len(writers)]
    send("主管", writer.name, f"请写《{topic}》一节")
    draft = writer.write(topic)
    for _ in range(2):                                 # 最多修改 2 次
        feedback = review(topic, draft)
        if feedback is None:
            send("评审员", "主管", f"《{topic}》通过")
            break
        send("评审员", writer.name, feedback)
        draft = writer.write(topic, feedback)
    card[topic] = draft

print("\n===== 复习卡片 =====")
for topic, text in card.items():
    print(f"■ {topic}：{text}")
print(f"\n共 {len(log)} 条消息")
```

只是写三小段文字，就产生了十几条消息。如果每条消息都是一次大模型调用，成本就是单个 Agent 的好几倍。

## 多 Agent 的代价

多 Agent 不是越多越好：

| 问题 | 说明 |
| --- | --- |
| 成本高 | 每个 Agent 都要调用模型，token 消耗可能是单 Agent 的数倍到数十倍 |
| 信息丢失 | Agent 之间只能通过消息传递信息，主管交代不清，工人就会做错或重复劳动 |
| 错误传递 | 上游 Agent 的错误会被下游当作事实继续使用，越传越偏 |
| 难以调试 | 出了问题，要从大量消息中找出是哪个 Agent 在哪一步出的错 |
| 互相迎合 | 评审 Agent 可能轻易认可，起不到检查作用 |

所以，**先用单个 Agent 把任务做好**，只有当任务确实能拆成相对独立的部分（例如需要并行调研多个方向），或者单个 Agent 的上下文已经装不下时，才考虑多 Agent。设计时要：写清每个 Agent 的职责和输出格式；记录完整的消息日志；评审尽量使用**客观标准**（测试、规则检查），而不是只让另一个模型“看看行不行”。

## 小结

- **多 Agent 系统**让多个 Agent 分工合作，通常是同一个模型配不同的提示词和工具。
- 好处：专业分工、并行处理、上下文隔离、相互检查。
- 常见模式：**路由、流水线、主管-工人、写作-评审、辩论/投票**。
- 代价：成本高、信息丢失、错误传递、难以调试；能用单 Agent 就不要用多 Agent。
- 设计要点：职责和格式清楚、记录消息日志、评审使用客观标准。

## 扩展阅读

- [How we built our multi-agent research system（Anthropic）](https://www.anthropic.com/research/multi-agent-research-system)（英文）：主管-工人模式的真实案例，讲了并行调研的收益、成本，以及怎样给子 Agent 交代任务。
- [Don’t Build Multi-Agents（Cognition）](https://cognition.com/blog/dont-build-multi-agents)（英文）：唱反调的工程文章，分析多 Agent 之间信息丢失、决策冲突的问题，和上一篇对照着读。
- [AutoGen: Enabling Next-Gen LLM Applications via Multi-Agent Conversation](https://arxiv.org/abs/2308.08155)（英文）：微软的多 Agent 对话框架论文，展示写作-评审、分工协作等多种组合方式。
- [Improving Factuality and Reasoning in Language Models through Multiagent Debate](https://arxiv.org/abs/2305.14325)（英文）：多 Agent 辩论的论文：多个模型互相质疑后再给出答案，能减少事实错误。
- [Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)（英文）：分析大量多 Agent 系统的失败记录并分类，对应本章“多 Agent 的代价”一节。
