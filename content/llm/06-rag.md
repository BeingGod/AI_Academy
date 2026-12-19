---
title: RAG 与向量检索
---
# RAG 与向量检索

直接问大模型“智学 AI 网站的测验怎么算通过？”，它多半答不上来，或者干脆编一个。原因是：

- 模型的知识来自训练数据，**不包含私有资料**（公司文档、课程讲义、你的笔记）；
- 训练数据有**截止日期**，之后的新信息它不知道；
- 不知道的时候，它常常会**编造**一个看起来合理的答案。

**RAG**（Retrieval-Augmented Generation，检索增强生成）的思路很朴素：**先查资料，再回答**。把和问题相关的资料找出来，和问题一起放进提示词，让模型“开卷考试”。

```text
              离线：建索引                                  在线：回答问题
 文档 → 切分成小段 → 每段算一个向量 → 存入向量库       问题 → 算向量 → 在向量库里找最相似的几段
                                                                      ↓
                                               把这几段资料 + 问题 拼成提示词 → 大模型生成回答
```

## 第一步：切分文档

文档往往很长，整篇放进提示词既浪费 token，也会干扰模型。所以先把文档切成几百字的小段（chunk）。为了避免一句话被从中间切断后丢失上下文，相邻两段通常会**重叠**一部分：

```python try
doc = ("闯关路线共 8 关。每关包括若干章节、章末练习和关底挑战。"
       "关底测验从题库中随机抽 10 题，答对 8 题即通过。"
       "测验未通过需要等待 10 分钟才能再考。"
       "第 1 到第 6 关还有编程挑战，测验和编程挑战都通过才算通关。")


def split(text, size=30, overlap=8):
    chunks, start = [], 0
    while start < len(text):
        chunks.append(text[start:start + size])
        start += size - overlap          # 每次前进 size - overlap 个字，留出重叠
    return chunks


for i, chunk in enumerate(split(doc)):
    print(i, chunk)
```

这里按固定字数切分，会把句子切断。实际应用中更常按段落、标题或句子切分，再控制每段的长度。

## 第二步：向量化与检索

检索的核心是第 2 章的思想：**把文字变成向量，用余弦相似度找最相近的**。

真实系统会用专门的**向量模型**（embedding model）把一段话变成几百到几千维的向量，含义相近的话，向量也相近。浏览器里跑不了向量模型，下面用一个简单的替代：统计每段文字里**相邻两个字**（如“测验”“验未”）出现的次数，作为它的向量。

```python try
import re
from collections import Counter
import math

docs = [
    "关底测验从本关题库中随机抽 10 题，答对 8 题即通过。",
    "测验未通过需要等待 10 分钟，之后可以重新抽题再考。",
    "第 1 到第 6 关有编程挑战，在浏览器中运行隐藏的测试用例。",
    "读完一章得 10 经验，章末练习首次答对每题得 5 经验，通关得 100 经验。",
    "跳级测验从前面各关的题库中抽 10 题，答对 90% 即可解锁本关。",
    "未登录也可以阅读教程和运行代码，但测验和编程挑战需要登录。",
]


def vectorize(text):
    text = re.sub(r"[\s，。、？！%,.?!]", "", text)        # 去掉空格和标点
    return Counter(text[i:i + 2] for i in range(len(text) - 1))


def cosine(a, b):
    dot = sum(a[k] * b[k] for k in a)
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


index = [vectorize(d) for d in docs]                    # 离线：给每段资料算好向量


def search(query, k=2):
    q = vectorize(query)
    scores = [cosine(q, v) for v in index]
    best = sorted(range(len(docs)), key=lambda i: -scores[i])[:k]
    return [(round(scores[i], 2), docs[i]) for i in best]


for query in ["测验要答对几题才能通过？", "没登录能不能运行代码？", "考试挂了多久能补考？"]:
    print("问题：", query)
    for score, doc in search(query):
        print(f"   {score:.2f}  {doc}")
```

前两个问题都找到了正确的资料。第三个问题“考试挂了多久能补考”和资料“测验未通过需要等待 10 分钟”意思一样，可是两者没有一个相同的二字词，相似度全是 0，检索完全失败，列出的两段只是碰巧排在前面。

这正是**向量模型**要解决的问题：它是在大量文本上训练出来的，知道“考试”和“测验”、“挂了”和“未通过”意思相近，能按**语义**而不是字面检索。实际系统还常常把语义检索和关键词检索结合起来（混合检索），再用一个**重排序**（rerank）模型对候选结果精细排序。

存放和检索大量向量的数据库叫**向量数据库**，例如 FAISS、Milvus、Chroma 等，它们能在上亿个向量里快速找到最相似的几个。

## 第三步：拼成提示词

找到资料后，把它们和问题一起放进提示词。注意要求模型**只根据资料回答**，并**注明出处**：

```python try
question = "测验没通过怎么办？"
retrieved = [
    ("规则 2", "测验未通过需要等待 10 分钟，之后可以重新抽题再考。"),
    ("规则 1", "关底测验从本关题库中随机抽 10 题，答对 8 题即通过。"),
]

context = "\n".join(f"[{source}] {text}" for source, text in retrieved)
prompt = f"""你是 智学 AI 网站的助教。请只根据下面的资料回答问题，并在句末用方括号注明出处。
如果资料中没有答案，请回答“资料中没有提到”，不要自己编造。

资料：
{context}

问题：{question}"""
print(prompt)
```

模型收到这样的提示词，就能回答“测验未通过需等待 10 分钟后重新抽题再考 [规则 2]”。用户还可以点开出处核对原文。

## 评估检索效果

RAG 的回答质量，首先取决于**有没有检索到正确的资料**：资料没找到，模型再聪明也答不对。常用的指标是**召回率@k**：在前 k 个结果中，找到正确资料的问题占多少。

```python try
# 每个测试问题，以及检索系统返回的前 3 段资料编号；正确答案在 docs 中的编号
results = {
    "测验几题及格？": ([0, 4, 2], 0),
    "没登录能做什么？": ([5, 2, 1], 5),
    "考试挂了多久能补考？": ([3, 4, 0], 1),
    "通关给多少经验？": ([3, 0, 1], 3),
    "怎样跳过前面的关卡？": ([2, 4, 1], 4),
}

for k in [1, 3]:
    hits = sum(answer in top[:k] for top, answer in results.values())
    print(f"召回率@{k}：{hits}/{len(results)} = {hits / len(results):.0%}")
```

改进检索（更好的切分方式、向量模型、混合检索、重排序）往往比更换大模型更能提升 RAG 的效果。

## RAG 的优点与局限

| 优点 | 局限 |
| --- | --- |
| 能使用私有资料和最新信息，更新资料不需要重新训练 | 检索不到正确资料时，回答依然会错 |
| 回答可以注明出处，便于核对 | 资料本身有错，回答也会错 |
| 明显减少编造 | 需要跨多份资料综合推理的问题，效果会变差 |
| 成本比微调低得多 | 多了检索环节，系统更复杂，回答变慢 |

## 小结

- **RAG = 先检索、再生成**：把相关资料放进提示词，让模型“开卷考试”。
- 流程：切分文档（带重叠）→ 向量化 → 存入向量库 → 按问题检索最相似的几段 → 拼成提示词 → 生成回答。
- 字面匹配找不到同义表达，所以要用**向量模型**做语义检索，常配合关键词检索和重排序。
- 提示词要求模型只根据资料回答、注明出处、资料没有就说没有。
- 检索效果用**召回率@k** 等指标评估。

## 扩展阅读

- [使用 FAISS 进行语义搜索（Hugging Face 课程）](https://huggingface.co/learn/llm-course/zh-CN/chapter5/6)：动手把文档变成向量、存进 FAISS 并按问题检索，就是 RAG 检索环节的完整实践。
- [Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks](https://arxiv.org/abs/2005.11401)（英文）：提出 RAG 这个名字的原始论文，展示了“先检索、再生成”如何提升知识类问答的效果。
- [Retrieval-Augmented Generation for Large Language Models: A Survey](https://arxiv.org/abs/2312.10997)（英文）：RAG 综述，系统整理了切分、检索、重排序、评估等各个环节的方法，适合想深入的同学。
- [Contextual Retrieval（Anthropic）](https://www.anthropic.com/research/contextual-retrieval)（英文）：介绍给文本块补充上下文、结合关键词检索和重排序来提升召回率的实用方法，附有实验数据。
- [Semantic Search（Sentence Transformers 文档）](https://sbert.net/examples/sentence_transformer/applications/semantic-search/README.html)（英文）：向量模型库的官方示例，讲清对称与非对称检索，并给出几行代码实现语义搜索。
