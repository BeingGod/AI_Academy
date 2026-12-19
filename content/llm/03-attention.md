---
title: 注意力与 Transformer（图解）
---
# 注意力与 Transformer（图解）

上一章的词向量有个问题：**一个词只有一个向量**。可是同一个词在不同句子里意思可能完全不同：

- 我**吃**了一个**苹果**。（水果）
- **苹果**公司**发布**了新**手机**。（公司）

人读句子时会自然地结合上下文理解每个词。大模型做到这一点靠的是**注意力机制**（attention）：处理每个词时，去“看”句子里的其他词，把相关词的信息融合进来，得到一个**结合了上下文的新向量**。

## 注意力的直觉：加权平均

注意力的计算分三步：

1. **打分**：当前词和句子里每个词（包括自己）算一个相关度分数；
2. **归一化**：用 Softmax 把分数变成和为 1 的权重；
3. **加权平均**：按权重把所有词的向量加起来，作为当前词的新向量。

先用最简单的版本，直接拿词向量的点积当相关度。词向量是手工设计的 3 维向量，三个维度分别表示“水果”“科技”“动作”的含义：

```python try
import numpy as np

vec = {
    "我":   [0.0, 0.0, 0.3],
    "吃":   [1.0, 0.0, 1.0],
    "苹果": [0.5, 0.5, 0.0],    # 本身含义模糊：一半水果、一半科技
    "发布": [0.0, 1.0, 1.0],
    "手机": [0.0, 1.0, 0.0],
}


def softmax(x):
    e = np.exp(x - x.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


def attention(words):
    X = np.array([vec[w] for w in words])
    scores = X @ X.T * 3          # 1. 打分（乘 3 只是为了让差别更明显）
    weights = softmax(scores)     # 2. 每一行变成和为 1 的权重
    return weights, weights @ X   # 3. 加权平均


for sentence in [["我", "吃", "苹果"], ["苹果", "发布", "手机"]]:
    weights, out = attention(sentence)
    i = sentence.index("苹果")
    print(" ".join(sentence))
    print("  「苹果」对各词的注意力：", dict(zip(sentence, weights[i].round(2))))
    print("  「苹果」的新向量 [水果, 科技, 动作]：", out[i].round(2))
```

同样是“苹果”，在第一句里它的注意力有相当一部分落在“吃”上，新向量偏向“水果”；在第二句里则偏向“科技”。**词向量本身没变，是注意力根据上下文给出了不同的新向量。**

## Query、Key、Value

真正的注意力不直接用词向量打分，而是先把每个词的向量 `x` 分别乘以三个可学习的矩阵，得到三个向量：

| 向量 | 计算 | 角色（以图书馆类比） |
| --- | --- | --- |
| **Query**（查询） | `q = x @ Wq` | 我想找什么：读者的借书需求 |
| **Key**（键） | `k = x @ Wk` | 我能提供什么：书脊上的标签 |
| **Value**（值） | `v = x @ Wv` | 我实际的内容：书的内容 |

用 Query 和每个 Key 做点积得到相关度，再用权重对 Value 加权平均。写成矩阵就是著名的公式：

```text
Attention(Q, K, V) = softmax( Q @ K.T / √d ) @ V
```

除以 `√d`（`d` 是向量维度）是为了防止维度很大时点积过大，导致 Softmax 几乎只给一个词权重。

生成文字时还有一个限制：**每个词只能看它前面的词**，不能偷看后面还没生成的内容。做法是把“后面的词”的分数设成负无穷，Softmax 之后权重就是 0。这叫**因果掩码**（causal mask）。

```python try
import numpy as np
import matplotlib.pyplot as plt

tokens = ["The", "cat", "sat", "on", "the", "mat"]
n, d = len(tokens), 8
rng = np.random.default_rng(1)
X = rng.normal(size=(n, d))                       # 6 个词的词向量
Wq, Wk, Wv = (rng.normal(size=(d, d)) / np.sqrt(d) for _ in range(3))

Q, K, V = X @ Wq, X @ Wk, X @ Wv
scores = Q @ K.T / np.sqrt(d)
mask = np.triu(np.ones((n, n), dtype=bool), k=1)   # 右上三角：后面的词
scores[mask] = -np.inf                             # 不许看后面
weights = np.exp(scores - scores.max(axis=1, keepdims=True))
weights /= weights.sum(axis=1, keepdims=True)
out = weights @ V

print("输出形状：", out.shape, "（每个词一个新向量）")
print("每行权重之和：", weights.sum(axis=1).round(3))

plt.imshow(weights, cmap="Blues")
plt.xticks(range(n), tokens)
plt.yticks(range(n), tokens)
plt.xlabel("attends to (Key)")
plt.ylabel("current word (Query)")
plt.colorbar()
plt.title("Causal self-attention weights")
plt.show()
```

图中第 `i` 行表示第 `i` 个词把注意力分给了哪些词。右上三角全是 0：每个词只能看自己和前面的词。这里的 `Wq`、`Wk`、`Wv` 是随机的，所以权重的分布没有特别含义；真实模型中，它们是训练出来的，会学到“动词关注主语”“代词关注它指代的名词”等模式。

## 多头注意力

一个句子里的词之间有多种关系：语法关系、指代关系、语义关系……只用一组 `Wq、Wk、Wv` 很难同时捕捉。**多头注意力**（multi-head attention）就是同时用多组（例如 32 组）独立的 `Wq、Wk、Wv`，每组叫一个“头”，各自关注不同的关系，最后把各个头的结果拼起来。

## 注意力不知道词的顺序

注意力是对所有词做加权平均，加法不在乎顺序。打乱输入的词序，每个词得到的新向量完全不变，只是跟着换了位置：

```python try
import numpy as np


def self_attention(X):
    scores = X @ X.T / np.sqrt(X.shape[1])
    w = np.exp(scores - scores.max(axis=1, keepdims=True))
    return (w / w.sum(axis=1, keepdims=True)) @ X


rng = np.random.default_rng(0)
X = rng.normal(size=(4, 6))          # 4 个词：“狗 咬 了 人”
perm = [3, 1, 2, 0]                  # 换成：“人 咬 了 狗”
out = self_attention(X)
out_perm = self_attention(X[perm])
print("打乱顺序后，结果只是跟着换了位置：", np.allclose(out[perm], out_perm))


def positional_encoding(n, d):
    """Transformer 原论文中的正弦位置编码：每个位置一个独特的向量"""
    pos = np.arange(n)[:, None]
    i = np.arange(d)[None, :]
    angle = pos / 10000 ** (2 * (i // 2) / d)
    return np.where(i % 2 == 0, np.sin(angle), np.cos(angle))


P = positional_encoding(4, 6)
out = self_attention(X + P)              # 词向量加上位置向量
out_perm = self_attention(X[perm] + P)   # 位置向量按新的位置加
print("加上位置编码后：", np.allclose(out[perm], out_perm))
```

“狗咬了人”和“人咬了狗”意思完全不同，所以模型必须知道词的位置。解决办法是给每个位置也准备一个向量，加到词向量上，这叫**位置编码**。原始 Transformer 用正弦函数生成位置向量；现在的大模型多用改进的方法（如旋转位置编码 RoPE），思想是一样的。

## Transformer：把注意力堆起来

**Transformer** 就是把“注意力 + 前馈网络”组成一个**块**，再把很多个块堆叠起来：

```text
          "床 前 明 月"
               │
      分词 → 词向量 + 位置编码
               │
   ┌───────────▼────────────┐
   │  多头自注意力（带因果掩码） │  词与词之间交换信息
   │      + 残差连接、归一化     │
   │  前馈网络（两层全连接）     │  每个词各自做非线性变换
   │      + 残差连接、归一化     │
   └───────────┬────────────┘
               │  重复 N 次（大模型有几十到上百层）
               ▼
   最后一个位置的向量 → 线性层 → Softmax
               │
   下一个 token 的概率：光 0.92、亮 0.03、……
```

这里的每个部件你其实都学过：前馈网络就是第 6 关的全连接层，残差连接就是把输入直接加到输出上（`x + f(x)`），能让很深的网络也训练得动。

Transformer 有几种常见的用法：

| 类型 | 注意力 | 代表模型 | 擅长 |
| --- | --- | --- | --- |
| 只用解码器（decoder-only） | 只看前文（因果掩码） | GPT 系列，以及几乎所有聊天大模型 | 生成文字 |
| 只用编码器（encoder-only） | 前后文都能看 | BERT | 理解文字：分类、检索 |
| 编码器-解码器 | 编码器双向，解码器单向 | 原始 Transformer、T5 | 翻译、摘要 |

## 上下文窗口

注意力要计算**每两个词之间**的分数，`n` 个 token 就有 `n × n` 个分数。上下文长度翻一倍，注意力的计算量就变成原来的 4 倍。所以每个模型都有一个能处理的最大长度，叫**上下文窗口**（context window），从几千到上百万个 token 不等。超出窗口的内容，模型根本看不到。

## 小结

- 注意力让每个词根据上下文得到新的向量：打分 → Softmax → 加权平均。
- 公式：`softmax(Q @ K.T / √d) @ V`，Q、K、V 由三个可学习的矩阵得到。
- 生成文字时使用**因果掩码**，每个词只能看前面的词。
- **多头注意力**同时捕捉多种关系；**位置编码**告诉模型词的顺序。
- **Transformer** = 注意力 + 前馈网络 + 残差连接，堆叠 N 层；聊天大模型都是 decoder-only 结构。
- 注意力的计算量随长度平方增长，模型有**上下文窗口**上限。

## 扩展阅读

- [The Illustrated Transformer（Jay Alammar）](https://jalammar.github.io/illustrated-transformer/)（英文）：最经典的 Transformer 图解，一张张图拆解 Q、K、V、多头注意力和位置编码，强烈推荐。
- [Attention in transformers, step-by-step（3Blue1Brown）](https://www.3blue1brown.com/lessons/attention)（英文）：用精美的动画展示注意力如何让词向量吸收上下文信息，非常适合建立直觉。
- [查询、键和值（动手学深度学习）](https://zh.d2l.ai/chapter_attention/queries-keys-values.html)：从数据库查询的类比讲起，推导注意力的 Q、K、V 公式，后续小节还讲了掩码和多头注意力。
- [自注意力与多头注意力（动手学深度学习）](https://zh.d2l.ai/chapter_attention/multihead-attention.html)：用代码实现自注意力和多头注意力，可以对照本章的 NumPy 例子加深理解。
- [Attention Is All You Need](https://arxiv.org/abs/1706.03762)（英文）：提出 Transformer 的原始论文，本章的缩放点积注意力、多头注意力和正弦位置编码都出自这里。
