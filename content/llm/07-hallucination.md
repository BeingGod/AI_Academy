---
title: 幻觉与局限
---
# 幻觉与局限

大模型能力很强，但它会犯一些人类不太会犯的错误。了解这些局限，才能放心地用好它。

## 什么是幻觉

**幻觉**（hallucination）是指模型一本正经地输出**不符合事实**的内容，例如：

- 编造不存在的论文、书籍、网址、法律条文，作者和页码都写得像模像样；
- 回答你“某位老师开过哪些课”，说得头头是道，其实全是猜的；
- 写代码时调用一个根本不存在的函数。

为什么会这样？回顾第 1 章：模型的任务是生成**看起来合理**的下一个词，而不是**查证事实**。对于训练数据里见过很多次的知识，“合理”和“正确”基本一致；对于冷门的、没见过的、需要精确记忆的内容，模型仍然会按语言规律生成一段“像样”的文字。此外，训练和评测往往奖励“给出答案”，而“我不确定”得不到分，这也在鼓励模型去猜。

最危险的是：**幻觉内容的语气和正确内容一样自信**，单看文字很难分辨。

## 错误会累积

生成一段长回答需要连续做几百次“选下一个词”的决定。哪怕每一步出错的概率很小，累积起来也不可忽视。下面做一个简化的估算（假设每一步是否出错相互独立）：

```python try
for p in [0.99, 0.999]:
    for n in [10, 100, 500]:
        print(f"每步正确率 {p}，连续 {n:>3} 步全部正确的概率：{p ** n:.1%}")
    print()
```

真实情况没有这么悲观，模型常常能在后面纠正前面的小偏差，但这说明了为什么**回答越长、推理链越长，越容易在某处出错**。

## 看不见单个字母

问大模型“strawberry 里有几个字母 r？”，早期的模型常常答错。这不是因为它不会数数，而是因为它**看到的不是字母，而是 token**：

```python try
vocab = {"straw": 3504, "berry": 15357, "st": 267, "raw": 1618, "r": 81, "s": 82, "t": 83}   # 一个虚构的小词表


def tokenize(word):
    tokens, i = [], 0
    while i < len(word):
        piece = max((v for v in vocab if word.startswith(v, i)), key=len)   # 最长匹配
        tokens.append(piece)
        i += len(piece)
    return tokens


word = "strawberry"
tokens = tokenize(word)
print("人看到的：", list(word))
print("模型看到的：", tokens, "→", [vocab[t] for t in tokens])
print("用代码数 r 的个数：", word.count("r"))
```

对模型来说，`strawberry` 就是两个编号 `3504` 和 `15357`，“里面有几个 r”需要它记住每个 token 的拼写。同理，**精确计算**（如多位数乘法）、**字数统计**、**倒序拼写**这类任务，对模型并不容易。解决办法是让模型**调用工具**：写一行代码去数、去算。这正是下一关 Agent 的核心思想。

## 其他常见局限

| 局限 | 表现 | 应对 |
| --- | --- | --- |
| 知识截止 | 不知道训练数据之后发生的事 | 联网搜索、RAG |
| 精确计算 | 大数运算、统计容易出错 | 让模型写代码或调用计算器 |
| 长上下文 | 资料很长时，中间部分的信息容易被忽略 | 只放相关内容，重要信息放在开头或结尾 |
| 迎合用户 | 你坚持一个错误观点，它可能顺着你说（谄媚） | 中立地提问，不要预设答案 |
| 不稳定 | 同一个问题，换个问法或重问一次，结果不同 | 多问几次，交叉验证 |
| 偏见 | 训练数据中的刻板印象会反映在回答里 | 审慎看待涉及人群的判断 |
| 不可解释 | 很难说清它为什么给出某个答案 | 重要决策要有人负责、可复核 |

## 降低幻觉的方法

**作为使用者**：

1. **重要信息必须核实**：引用、数据、法规、医疗建议，查原始出处。
2. **提供资料**：把相关文档给它，要求“只根据资料回答”（第 6 章 RAG）。
3. **允许它说不知道**：在提示词中明确写出来。
4. **要求给出处和推理过程**，方便你检查。
5. **让它用工具**：计算交给代码，事实交给搜索。

**作为开发者**，还有一个常用的技巧叫**自洽性**（self-consistency）：同一个问题让模型独立回答多次（使用较高的温度），取**出现次数最多**的答案。原理是正确答案往往殊途同归，错误答案则五花八门：

```python try
import random
from collections import Counter

rng = random.Random(0)


def ask_model():
    """模拟一个模型：60% 的概率答对 42，否则随机给出一个错误答案"""
    return 42 if rng.random() < 0.6 else rng.choice([40, 41, 43, 44, 24, 420])


trials = 2000
for n in [1, 3, 5, 9]:
    correct = 0
    for _ in range(trials):
        answers = [ask_model() for _ in range(n)]
        vote = Counter(answers).most_common(1)[0][0]      # 少数服从多数
        correct += vote == 42
    print(f"每题问 {n} 次再投票：正确率 {correct / trials:.1%}")
```

单次回答只有 60% 的正确率，投票后明显提高。代价是要多调用几次模型。这个方法只适用于**答案可以比较是否相同**的问题（如数学题、选择题）。

## 小结

- **幻觉**：模型生成流畅、自信但不符合事实的内容，根源是它在生成“合理”的文字，而不是查证事实。
- 回答越长、推理链越长，越容易在某一步出错。
- 模型看到的是 token，不是字母，因此不擅长数字母、精确计算，这类任务应交给工具。
- 其他局限：知识截止、长上下文中间信息被忽略、迎合用户、不稳定、偏见、不可解释。
- 应对：核实重要信息、提供资料、允许说不知道、要求出处、使用工具；开发者可以用**自洽性投票**提高准确率。

## 扩展阅读

- [减少幻觉（Claude 文档）](https://platform.claude.com/docs/zh-CN/test-and-evaluate/strengthen-guardrails/reduce-hallucinations)：官方中文指南，介绍允许说不知道、要求先引用原文、核验出处等降低幻觉的具体做法。
- [Why language models hallucinate（OpenAI）](https://openai.com/index/why-language-models-hallucinate/)（英文）：OpenAI 解释幻觉的根源：训练和评测方式会奖励“猜答案”，而不是承认不确定。
- [Extrinsic Hallucinations in LLMs（Lilian Weng）](https://lilianweng.github.io/posts/2024-07-07-hallucination/)（英文）：全面梳理幻觉的成因、检测方法和缓解手段，资料详实，适合进一步深入。
- [Lost in the Middle: How Language Models Use Long Contexts](https://arxiv.org/abs/2307.03172)（英文）：发现模型容易忽略长上下文中间部分信息的论文，对应本章表格里的“长上下文”局限。
- [Self-Consistency Improves Chain of Thought Reasoning in Language Models](https://arxiv.org/abs/2203.11171)（英文）：自洽性投票的原始论文：同一题多次推理、取最多的答案，准确率明显提升。
