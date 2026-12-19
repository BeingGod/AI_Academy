---
title: 损失函数
---
# 损失函数

**损失函数**（loss）用一个数字衡量“模型预测得有多差”。训练的目标，就是用梯度下降把这个数字降到最小。选对损失函数，等于告诉模型“什么才算好”。

## 回归：MSE 与 MAE

预测数值（房价、温度）的任务叫**回归**，常用两种损失：

- **均方误差 MSE** = 平均((预测 - 真实)²)
- **平均绝对误差 MAE** = 平均(|预测 - 真实|)

```python try
import numpy as np

y_true = np.array([3.0, 5.0, 2.5, 7.0])
y_pred = np.array([2.5, 5.0, 4.0, 8.0])

mse = ((y_pred - y_true) ** 2).mean()
mae = np.abs(y_pred - y_true).mean()
print(f"MSE = {mse:.4f}")
print(f"MAE = {mae:.4f}")
print(f"RMSE = {np.sqrt(mse):.4f}（MSE 开根号，单位与原数据相同）")
```

MSE 把误差平方，**大误差会被放大**。所以 MSE 对异常值很敏感，MAE 则更“宽容”：

```python try
import numpy as np

y_true = np.array([10.0, 12.0, 11.0, 13.0, 12.0])
y_pred = np.array([11.0, 12.0, 10.0, 13.0, 12.0])
print("正常时：MSE =", ((y_pred - y_true) ** 2).mean(), " MAE =", np.abs(y_pred - y_true).mean())

y_true[4] = 50.0          # 出现一个异常值
print("有异常值：MSE =", ((y_pred - y_true) ** 2).mean(), " MAE =", np.abs(y_pred - y_true).mean())
```

一个异常值让 MSE 从 0.4 暴涨到 289.2，MAE 只从 0.4 变成 8。数据里异常值多时，可以考虑 MAE 或对异常值更稳健的损失。

## 损失函数的形状

把损失看作参数的函数，就能看到梯度下降面对的“地形”。假设模型只预测一个常数 `c`，看看两种损失随 `c` 的变化：

```python try
import numpy as np
import matplotlib.pyplot as plt

y = np.array([1.0, 2.0, 2.5, 3.0, 9.0])
c = np.linspace(0, 10, 300)
mse = ((c[:, None] - y) ** 2).mean(axis=1)
mae = np.abs(c[:, None] - y).mean(axis=1)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(9, 3.2))
ax1.plot(c, mse)
ax1.axvline(y.mean(), color="#e8453c", ls="--", label=f"mean = {y.mean():.1f}")
ax1.set_title("MSE")
ax1.legend()
ax2.plot(c, mae, color="#0f9d8a")
ax2.axvline(np.median(y), color="#e8453c", ls="--", label=f"median = {np.median(y):.1f}")
ax2.set_title("MAE")
ax2.legend()
plt.tight_layout()
plt.show()
```

有意思的结论：**让 MSE 最小的常数是均值，让 MAE 最小的常数是中位数**。这也解释了为什么 MAE 不怕异常值，因为中位数不受极端值影响。

## 分类：交叉熵

预测类别（是否垃圾邮件、是哪种花）的任务叫**分类**。模型输出的是概率，常用**交叉熵**（cross-entropy）损失。

二分类时，设真实标签 `y` 是 0 或 1，模型预测 `y = 1` 的概率是 `p`：

`损失 = -[y · ln(p) + (1 - y) · ln(1 - p)]`

```python try
import numpy as np


def binary_cross_entropy(y, p):
    p = np.clip(p, 1e-12, 1 - 1e-12)      # 避免 log(0)
    return -(y * np.log(p) + (1 - y) * np.log(1 - p))


# 真实标签是 1（是垃圾邮件）
for p in [0.99, 0.9, 0.6, 0.5, 0.1, 0.01]:
    print(f"预测概率 {p:<4} → 损失 {binary_cross_entropy(1, p):.3f}")
```

预测越自信且正确，损失越接近 0；**自信地答错**（真实是 1 却预测 0.01）损失会非常大。这正是我们想要的：狠狠惩罚“自信的错误”。

```python try
import numpy as np
import matplotlib.pyplot as plt

p = np.linspace(0.01, 0.99, 200)
plt.figure(figsize=(5, 3.5))
plt.plot(p, -np.log(p), label="true label = 1")
plt.plot(p, -np.log(1 - p), label="true label = 0")
plt.xlabel("predicted probability of class 1")
plt.ylabel("loss")
plt.legend()
plt.grid(alpha=0.3)
plt.show()
```

## 多分类交叉熵

多分类时，模型用 Softmax 输出每个类别的概率，损失就是 **`-ln(正确类别的概率)`**：

```python try
import numpy as np


def softmax(z):
    e = np.exp(z - z.max(axis=1, keepdims=True))
    return e / e.sum(axis=1, keepdims=True)


scores = np.array([[2.0, 1.0, 0.1],     # 样本 1 的打分
                   [0.5, 2.5, 0.3],     # 样本 2
                   [1.2, 0.8, 0.9]])    # 样本 3
labels = np.array([0, 1, 2])            # 正确类别

probs = softmax(scores)
correct = probs[np.arange(len(labels)), labels]
print("正确类别的概率：", correct.round(3))
print("每个样本的损失：", (-np.log(correct)).round(3))
print("平均交叉熵：", round(float(-np.log(correct).mean()), 4))
```

大模型的预训练，本质上就是在海量文本上最小化“预测下一个词”的交叉熵。

## 怎么选

| 任务 | 模型输出 | 常用损失 |
| --- | --- | --- |
| 回归 | 一个数 | MSE（默认）、MAE（异常值多时） |
| 二分类 | 一个概率 | 二分类交叉熵 |
| 多分类 | 每类一个概率（Softmax） | 多分类交叉熵 |

## 小结

- 损失函数衡量预测有多差，训练就是最小化损失。
- MSE 惩罚大误差、对异常值敏感；MAE 更稳健。
- 交叉熵用于分类，会重罚“自信的错误”。
- 多分类交叉熵 = `-ln(正确类别的概率)` 的平均。

## 扩展阅读

- [线性回归：损失函数](https://developers.google.com/machine-learning/crash-course/linear-regression/loss?hl=zh-cn)：Google 机器学习速成课程，对比 MSE 和 MAE，并解释离群值对两者影响为什么不同。
- [逻辑回归：损失和正则化](https://developers.google.com/machine-learning/crash-course/logistic-regression/loss-regularization?hl=zh-cn)：讲二分类为什么用对数损失（交叉熵）而不是平方误差。
- [动手学深度学习：交叉熵损失](https://zh.d2l.ai/chapter_linear-classification/softmax-regression.html#sec-softmax-regression-loss-func)：从最大似然推导多分类交叉熵，并给出它对 softmax 输出的梯度。
- [Visual Information Theory](https://colah.github.io/posts/2015-09-Visual-Information/)（英文）：Chris Olah 用图解讲熵、交叉熵和 KL 散度，想弄懂交叉熵名字的来历就读这篇。
