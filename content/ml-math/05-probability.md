---
title: 概率与常见分布
---
# 概率与常见分布

现实数据总有不确定性：同样身高的人体重不同，同一封邮件可能是也可能不是垃圾邮件。机器学习用**概率**来描述这种不确定性。分类模型输出的“是垃圾邮件的概率 0.93”、大模型“预测下一个词”，都是概率。

## 用模拟理解概率

**概率**是某件事在大量重复试验中发生的比例。用随机数模拟，可以直观地看到这一点：

```python try
import numpy as np

rng = np.random.default_rng(42)
for n in [10, 100, 10_000, 1_000_000]:
    coins = rng.integers(0, 2, size=n)          # 0 = 反面，1 = 正面
    print(f"抛 {n:>9,} 次，正面比例 = {coins.mean():.4f}")
```

次数越多，比例越接近 0.5。这叫**大数定律**。

## 均值、方差与标准差

- **均值**（期望）：数据的“中心”。
- **方差**：每个数据与均值之差的平方的平均，衡量数据有多“分散”。
- **标准差**：方差开根号，单位和原数据一致。

```python try
import numpy as np

a = np.array([70, 72, 75, 78, 80])
b = np.array([40, 60, 75, 90, 110])
for name, s in [("A 班", a), ("B 班", b)]:
    print(f"{name}：均值 {s.mean():.1f}，方差 {s.var():.1f}，标准差 {s.std():.1f}")
```

两个班的平均分一样，但 B 班的分数分散得多。上一关的“标准化”就是 `(x - 均值) / 标准差`。

## 常见分布

**分布**描述一个随机变量取各个值的概率。

| 分布 | 描述 | 例子 |
| --- | --- | --- |
| 均匀分布 | 区间内每个值概率相同 | 随机初始化参数 |
| 伯努利分布 | 只有两种结果，成功概率为 p | 抛一次硬币、是否点击广告 |
| 二项分布 | n 次伯努利试验中成功的次数 | 投 10 次篮，命中几次 |
| 正态分布 | 钟形曲线，由均值 μ 和标准差 σ 决定 | 身高、测量误差 |

```python try
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
fig, axes = plt.subplots(1, 3, figsize=(10, 3))
axes[0].hist(rng.uniform(0, 1, 5000), bins=30, color="#9cc6f7")
axes[0].set_title("Uniform(0, 1)")
axes[1].hist(rng.binomial(10, 0.7, 5000), bins=np.arange(12) - 0.5, color="#056de8")
axes[1].set_title("Binomial(n=10, p=0.7)")
axes[2].hist(rng.normal(170, 7, 5000), bins=40, color="#0f9d8a")
axes[2].set_title("Normal(170, 7)")
plt.tight_layout()
plt.show()
```

正态分布有个好用的经验法则：约 68% 的数据落在均值 ±1 个标准差内，约 95% 落在 ±2 个标准差内。

```python try
import numpy as np

rng = np.random.default_rng(1)
heights = rng.normal(170, 7, 100_000)
within1 = np.mean(np.abs(heights - 170) <= 7)
within2 = np.mean(np.abs(heights - 170) <= 14)
print(f"±1σ 内：{within1:.1%}，±2σ 内：{within2:.1%}")
```

## 条件概率与贝叶斯公式

**条件概率** `P(A | B)` 表示“已知 B 发生的情况下 A 发生的概率”。**贝叶斯公式**把它反过来：

`P(A | B) = P(B | A) · P(A) / P(B)`

经典例子：某疾病发病率 1%，检测准确率 99%（患病者 99% 测出阳性，健康者 1% 误报阳性）。一个人检测阳性，他真正患病的概率是多少？

```python try
p_sick = 0.01
p_pos_given_sick = 0.99
p_pos_given_healthy = 0.01

p_pos = p_pos_given_sick * p_sick + p_pos_given_healthy * (1 - p_sick)
p_sick_given_pos = p_pos_given_sick * p_sick / p_pos
print(f"检测阳性的概率：{p_pos:.4f}")
print(f"阳性者真正患病的概率：{p_sick_given_pos:.1%}")
```

答案只有 50%！因为健康的人太多，即使误报率只有 1%，误报的人数也和真正患病的人一样多。这提醒我们：评价模型时，不能只看“准确率”，还要考虑类别比例，后面的“模型评估”一章会细讲。

```python try
import numpy as np

rng = np.random.default_rng(0)
n = 1_000_000
sick = rng.random(n) < 0.01
positive = np.where(sick, rng.random(n) < 0.99, rng.random(n) < 0.01)
print(f"模拟结果：阳性者中患病的比例 = {sick[positive].mean():.1%}")
```

## Softmax：把分数变成概率

分类模型最后会给每个类别打一个分数（可正可负），**Softmax** 把它们变成和为 1 的概率：`pᵢ = e^(zᵢ) / Σ e^(zⱼ)`。分数越高，概率越大。

```python try
import numpy as np


def softmax(z):
    z = z - z.max()            # 减去最大值，防止 e^z 溢出，不影响结果
    e = np.exp(z)
    return e / e.sum()


scores = np.array([2.0, 1.0, 0.1])   # 模型对 [猫, 狗, 鸟] 的打分
p = softmax(scores)
print(p.round(3), "和为", p.sum())
print("预测类别：", ["猫", "狗", "鸟"][p.argmax()])
```

大模型生成文字时，就是对词表里每个词打分，经过 Softmax 得到“下一个词”的概率分布，再从中挑选。

## 小结

- 概率是大量重复试验中发生的比例，可以用随机模拟来估计。
- 均值描述中心，方差和标准差描述分散程度。
- 常见分布：均匀、伯努利、二项、正态。
- 贝叶斯公式提醒我们关注“基础比例”；Softmax 把分数变成概率。

## 扩展阅读

- [动手学深度学习：概率与统计](https://zh.d2l.ai/chapter_preliminaries/probability.html)：从模拟抛硬币讲到期望、方差和贝叶斯定理，还有医学检测的例子，和本章思路一致。
- [Seeing Theory：Basic Probability](https://seeing-theory.brown.edu/basic-probability/index.html)（英文）：布朗大学的交互式可视化，亲手抛硬币、掷骰子，直观感受频率如何逼近概率。
- [Seeing Theory：Probability Distributions](https://seeing-theory.brown.edu/probability-distributions/index.html)（英文）：可以拖动参数观察伯努利、二项、正态等分布的形状变化。
- [Bayes theorem, the geometry of changing beliefs](https://www.3blue1brown.com/lessons/bayes-theorem)（英文）：3Blue1Brown 用面积图讲贝叶斯公式，把“基础比例”为什么重要讲得非常清楚。
- [动手学深度学习：softmax 运算](https://zh.d2l.ai/chapter_linear-classification/softmax-regression.html#sec-softmax-operation)：讲 softmax 如何把任意分数变成和为 1 的概率，以及它在分类模型中的作用。
