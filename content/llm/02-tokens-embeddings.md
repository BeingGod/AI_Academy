---
title: 分词与词向量
---
# 分词与词向量

神经网络只会处理数字。要让模型读懂文字，需要两步：先把文字切成一个个小单位，叫**分词**（tokenization），切出来的单位叫 **token**；再把每个 token 变成一串数字，叫**词向量**（embedding）。

```text
"我在图书馆学习"
   ↓ 分词
["我", "在", "图书馆", "学习"]
   ↓ 查词表，换成编号
[15, 8, 1023, 57]
   ↓ 查词向量表
4 个向量，每个向量有几千个数字  →  送进神经网络
```

## 怎么切：字、词还是子词

切分的方式有三种：

| 方式 | 例子（unhappiness） | 优点 | 缺点 |
| --- | --- | --- | --- |
| 按字符 | u n h a p p i n e s s | 词表很小，不会遇到不认识的字符 | 序列很长，单个字符几乎没有含义 |
| 按词 | unhappiness | 每个单位有完整含义 | 词表巨大，遇到新词就不认识 |
| 按**子词** | un happi ness | 常见词是一个 token，罕见词拆成常见片段 | 需要先“学”出一个词表 |

大模型都采用**子词**。最常用的算法是 **BPE**（Byte Pair Encoding，字节对编码）：从单个字符开始，反复把语料中**最常一起出现的相邻两个片段**合并成一个新片段，直到词表达到预定的大小（通常几万到几十万个）。

下面在一个很小的英文语料上运行 BPE，数字表示每个词出现的次数：

```python try
from collections import Counter

corpus = {"low": 5, "lower": 2, "newest": 6, "widest": 3}
words = {tuple(word): n for word, n in corpus.items()}   # 先拆成单个字母


def merge(words, pair):
    merged = {}
    for symbols, n in words.items():
        out, i = [], 0
        while i < len(symbols):
            if i < len(symbols) - 1 and (symbols[i], symbols[i + 1]) == pair:
                out.append(symbols[i] + symbols[i + 1])
                i += 2
            else:
                out.append(symbols[i])
                i += 1
        merged[tuple(out)] = n
    return merged


for step in range(1, 7):
    pairs = Counter()
    for symbols, n in words.items():
        for pair in zip(symbols, symbols[1:]):
            pairs[pair] += n
    best = max(pairs, key=pairs.get)
    words = merge(words, best)
    print(f"第 {step} 次合并：{best} → {''.join(best)}（出现 {pairs[best]} 次）")

print("\n现在每个词被切成：")
for symbols in words:
    print("  ", " | ".join(symbols))
```

几轮合并之后，`est`、`low` 这样的常见片段变成了一个 token。真实的分词器在几十 GB 的文本上做同样的事，学出的词表里既有常见的整词，也有词缀和单个字符。

中文也一样：常见的词（如“学习”“大学”）往往是一个 token，生僻字可能被拆成多个 token。**同样一段话，用的 token 数因分词器而异**。大模型的上下文长度和 API 计费都按 token 计算，而不是按字数。

## 从 token 到编号

学好词表后，分词就是在文本里找词表中的片段，并换成它在词表中的编号。下面用“最长匹配”做个演示：每次从当前位置开始，尽量匹配词表中最长的片段。

```python try
vocab = ["[UNK]", "我", "在", "图书", "馆", "大学", "图书馆", "学", "习", "学习",
         "人工", "智能", "人工智能", "很", "有趣", "。"]
token_to_id = {token: i for i, token in enumerate(vocab)}
max_len = max(len(token) for token in vocab)


def tokenize(text):
    tokens, i = [], 0
    while i < len(text):
        for size in range(min(max_len, len(text) - i), 0, -1):   # 从最长开始试
            piece = text[i:i + size]
            if piece in token_to_id:
                tokens.append(piece)
                i += size
                break
        else:
            tokens.append("[UNK]")      # 词表里没有这个字
            i += 1
    return tokens


for sentence in ["我在图书馆学习人工智能。", "人工智能很有趣。", "我在咖啡馆学习。"]:
    tokens = tokenize(sentence)
    print(tokens)
    print("  编号：", [token_to_id[t] for t in tokens])
```

注意最后一句：“咖”“啡”不在词表里，变成了 `[UNK]`（未知）。真实的分词器会退回到更底层的**字节**来表示任何字符，所以不会出现未知 token，代价是生僻字要用好几个 token。

## 词向量：用一串数字表示一个词

编号只是个序号，`5` 和 `6` 挨得近，不代表对应的词意思相近。所以模型还有一张**词向量表**（embedding 矩阵）：词表里有多少个 token 就有多少行，每行是一个向量。把编号换成向量，就是**按编号取出这一行**：

```python try
import numpy as np

vocab_size, dim = 16, 4                     # 真实模型：词表约 10 万，维度几千
rng = np.random.default_rng(0)
embedding = rng.normal(size=(vocab_size, dim)).round(2)   # 训练前是随机数

ids = [1, 2, 6, 9]                          # “我 在 图书馆 学习” 的编号
vectors = embedding[ids]                    # 查表：一次取出 4 行
print("embedding 矩阵形状：", embedding.shape)
print("4 个 token 的词向量：")
print(vectors)
print("形状：", vectors.shape)
```

这张表一开始是随机的，和网络的其他权重一起训练。训练结束后，**意思相近的词，向量也会彼此靠近**。

## 用余弦相似度衡量词义

第 4 关学过，衡量两个向量方向是否一致可以用**余弦相似度**：越接近 1 越相似。

真实的词向量有几千维，每一维的含义说不清楚。为了便于理解，下面手工设计 5 维的“词向量”，每一维代表一个特征：皇室、男性、女性、年轻、水果。

```python try
import numpy as np

features = ["皇室", "男性", "女性", "年轻", "水果"]
words = {
    "国王": [0.95, 0.90, 0.05, 0.30, 0.00],
    "王后": [0.95, 0.05, 0.90, 0.30, 0.00],
    "男人": [0.10, 0.90, 0.05, 0.40, 0.00],
    "女人": [0.10, 0.05, 0.90, 0.40, 0.00],
    "王子": [0.90, 0.85, 0.05, 0.90, 0.00],
    "公主": [0.90, 0.05, 0.85, 0.90, 0.00],
    "苹果": [0.00, 0.00, 0.00, 0.10, 0.95],
    "香蕉": [0.00, 0.00, 0.00, 0.10, 0.90],
}
vec = {w: np.array(v) for w, v in words.items()}


def cosine(a, b):
    return a @ b / (np.linalg.norm(a) * np.linalg.norm(b))


print("国王 vs 王后：", round(cosine(vec["国王"], vec["王后"]), 3))
print("国王 vs 王子：", round(cosine(vec["国王"], vec["王子"]), 3))
print("国王 vs 苹果：", round(cosine(vec["国王"], vec["苹果"]), 3))

# 著名的类比：国王 - 男人 + 女人 ≈ ?
target = vec["国王"] - vec["男人"] + vec["女人"]
ranking = sorted((w for w in vec if w not in ("国王", "男人", "女人")), key=lambda w: -cosine(target, vec[w]))
print("国王 - 男人 + 女人 最接近：", [(w, round(cosine(target, vec[w]), 3)) for w in ranking[:3]])
```

“国王 − 男人 + 女人 ≈ 王后”这个例子来自 2013 年的 word2vec 研究：从“国王”里减去“男性”的成分、加上“女性”的成分，就得到了“王后”。真实模型中的词向量是从海量文本中自动学出来的，并没有人告诉它哪一维代表性别，但它依然能学到类似的结构，因为**经常出现在相似上下文中的词，含义也相近**。

## 把词向量画出来

把 5 维向量降到 2 维（用第 4 关学过的矩阵分解 SVD，这就是主成分分析 PCA），就能在平面上看到词与词之间的关系。图中用英文标注：

```python try
import numpy as np
import matplotlib.pyplot as plt

words = {
    "king": [0.95, 0.90, 0.05, 0.30, 0.00], "queen": [0.95, 0.05, 0.90, 0.30, 0.00],
    "man": [0.10, 0.90, 0.05, 0.40, 0.00], "woman": [0.10, 0.05, 0.90, 0.40, 0.00],
    "prince": [0.90, 0.85, 0.05, 0.90, 0.00], "princess": [0.90, 0.05, 0.85, 0.90, 0.00],
    "apple": [0.00, 0.00, 0.00, 0.10, 0.95], "banana": [0.00, 0.00, 0.00, 0.10, 0.90],
}
X = np.array(list(words.values()))
Xc = X - X.mean(axis=0)
U, S, Vt = np.linalg.svd(Xc)
points = Xc @ Vt[:2].T                      # 投影到最主要的两个方向

plt.figure(figsize=(6, 4.5))
plt.scatter(points[:, 0], points[:, 1])
offsets = {"prince": (-42, 0), "princess": (-56, 0), "banana": (-10, -16)}   # 避免标签重叠
for (x, y), word in zip(points, words):
    plt.annotate(word, (x, y), xytext=offsets.get(word, (6, 4)), textcoords="offset points")
for a, b in [("man", "woman"), ("king", "queen"), ("prince", "princess")]:
    i, j = list(words).index(a), list(words).index(b)
    plt.annotate("", points[j], points[i], arrowprops=dict(arrowstyle="->", color="gray"))
plt.margins(x=0.2)
plt.title("Word vectors projected to 2D")
plt.show()
```

可以看到：两种水果聚在一起，远离人物；“男 → 女”的三个箭头方向和长度几乎相同，说明“性别”在向量空间里是一个固定的方向。

## 小结

- **分词**把文字切成 token；大模型使用 BPE 等**子词**分词，常见词是一个 token，罕见词拆成多个片段。
- 上下文长度和 API 计费都按 **token** 计算。
- 每个 token 先换成**编号**，再通过 **embedding 矩阵**查表得到**词向量**。
- 训练后，意思相近的词向量也相近，可以用**余弦相似度**衡量；向量的加减还能表达“性别”这样的关系。

## 扩展阅读

- [BPE tokenization 算法（Hugging Face 课程）](https://huggingface.co/learn/llm-course/zh-CN/chapter6/5)：一步步演示 BPE 如何训练词表、如何切分新文本，还附有可运行的代码，和本章的例子一一对应。
- [Tokenizers（Hugging Face 课程）](https://huggingface.co/learn/llm-course/zh-CN/chapter2/4)：对比按字符、按词、按子词三种分词方式，并演示真实分词器如何把文字变成编号。
- [词嵌入（word2vec）（动手学深度学习）](https://zh.d2l.ai/chapter_natural-language-processing-pretraining/word2vec.html)：讲解 word2vec 的跳元模型和连续词袋模型，弄清词向量是怎么从上下文中训练出来的。
- [The Illustrated Word2vec（Jay Alammar）](https://jalammar.github.io/illustrated-word2vec/)（英文）：用大量图示解释词向量和“国王 − 男人 + 女人 ≈ 王后”的类比，直观易懂。
- [Neural Machine Translation of Rare Words with Subword Units](https://arxiv.org/abs/1508.07909)（英文）：把 BPE 引入自然语言处理的原始论文，说明子词分词为什么能解决罕见词和新词的问题。
