---
title: 优化器与训练技巧
---
# 优化器与训练技巧

有了梯度，接下来是“怎么走”。最朴素的梯度下降在深度学习里常常太慢或不稳定，于是有了各种**优化器**。此外，训练大网络还需要一些防止过拟合的技巧。

## 朴素梯度下降的困境

损失函数的“地形”经常是狭长的山谷：一个方向很陡，另一个方向很平。梯度下降会在陡的方向来回震荡，在平的方向却进展缓慢。

```python try
import numpy as np


def grad(p):                 # f(x, y) = 0.05·x² + 10·y²，一个狭长的山谷
    return np.array([0.1 * p[0], 20 * p[1]])


p = np.array([-8.0, 1.0])
lr = 0.09
for step in range(1, 31):
    p = p - lr * grad(p)
    if step % 5 == 0:
        print(f"第 {step:>2} 步：x = {p[0]:7.3f}，y = {p[1]:7.3f}")
```

`y` 方向每一步都在正负之间跳，`x` 方向却 30 步只走了不到四分之一（从 -8 到 -6.1）。学习率再大一点，`y` 方向就会发散；再小一点，`x` 方向就更慢了。

## 动量（Momentum）

想象一个小球滚下山坡：它有**惯性**，会沿着一直向下的方向越滚越快，来回震荡的方向则相互抵消。

```
v = β·v + 梯度          # 速度：累积历史梯度，β 通常取 0.9
参数 = 参数 - 学习率 × v
```

## Adam

**Adam** 结合了动量和“自适应学习率”：对每个参数单独记录梯度平方的平均，梯度一直很大的方向自动减小步长，一直很小的方向自动加大步长。它对学习率不太敏感，是深度学习最常用的默认优化器。

```
m = β₁·m + (1 - β₁)·g          # 梯度的平均（动量）
s = β₂·s + (1 - β₂)·g²         # 梯度平方的平均
参数 = 参数 - 学习率 × m̂ / (√ŝ + ε)    # m̂、ŝ 是修正了初始偏差的 m、s
```

三种优化器在同一个山谷里的路线对比：

```python try
import numpy as np
import matplotlib.pyplot as plt


def grad(p):
    return np.array([0.1 * p[0], 20 * p[1]])


def run(kind, steps=40):
    p, v, m, s = np.array([-8.0, 1.0]), np.zeros(2), np.zeros(2), np.zeros(2)
    path = [p.copy()]
    for t in range(1, steps + 1):
        g = grad(p)
        if kind == "SGD":
            p = p - 0.09 * g
        elif kind == "Momentum":
            v = 0.9 * v + g
            p = p - 0.05 * v
        else:
            m = 0.9 * m + 0.1 * g
            s = 0.999 * s + 0.001 * g ** 2
            m_hat, s_hat = m / (1 - 0.9 ** t), s / (1 - 0.999 ** t)
            p = p - 0.25 * m_hat / (np.sqrt(s_hat) + 1e-8)
        path.append(p.copy())
    return np.array(path)


xx, yy = np.meshgrid(np.linspace(-9, 2, 200), np.linspace(-1.5, 1.5, 200))
plt.figure(figsize=(7, 3.2))
plt.contour(xx, yy, 0.05 * xx ** 2 + 10 * yy ** 2, levels=15, cmap="Greys", alpha=0.5)
for kind, color in [("SGD", "#e8453c"), ("Momentum", "#0f9d8a"), ("Adam", "#056de8")]:
    path = run(kind)
    plt.plot(path[:, 0], path[:, 1], "o-", ms=2.5, color=color, label=kind)
    print(f"{kind:<8} 40 步后到达 ({path[-1, 0]:.3f}, {path[-1, 1]:.3f})")
plt.legend()
plt.title("Optimizers in a narrow valley (minimum at 0, 0)")
plt.show()
```

## 在真实网络上比较

scikit-learn 的 `MLPClassifier` 可以选择优化器，训练后用 `loss_curve_` 查看每一轮的损失：

```python try
import warnings
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPClassifier

warnings.filterwarnings("ignore")            # 忽略“未收敛”提示
X, y = load_digits(return_X_y=True)
X = X / 16.0

settings = {
    "SGD": dict(solver="sgd", learning_rate_init=0.05, momentum=0.0),
    "SGD + momentum": dict(solver="sgd", learning_rate_init=0.05, momentum=0.9),
    "Adam": dict(solver="adam", learning_rate_init=0.005),
}
plt.figure(figsize=(6, 3.5))
for name, kw in settings.items():
    mlp = MLPClassifier(hidden_layer_sizes=(32,), max_iter=40, random_state=0, **kw).fit(X, y)
    plt.plot(mlp.loss_curve_, label=name)
plt.yscale("log")
plt.xlabel("epoch")
plt.ylabel("loss")
plt.legend()
plt.show()
```

## 学习率调度

训练初期用较大的学习率快速前进，后期减小学习率精细调整，通常效果更好。常见做法有：每隔若干轮乘以 0.1（阶梯衰减）、按余弦曲线逐渐减小（余弦退火），以及训练开始时先从很小的学习率慢慢升上去（预热，warmup），大模型训练基本都会用。

```python try
import numpy as np
import matplotlib.pyplot as plt

epochs = np.arange(100)
step = 0.1 * 0.1 ** (epochs // 40)
cosine = 0.05 * (1 + np.cos(np.pi * epochs / 100))
warmup = np.where(epochs < 10, 0.1 * (epochs + 1) / 10, cosine * 2)

plt.figure(figsize=(6, 3))
plt.plot(step, label="step decay")
plt.plot(cosine * 2, label="cosine")
plt.plot(warmup, "--", label="warmup + cosine")
plt.xlabel("epoch")
plt.ylabel("learning rate")
plt.legend()
plt.show()
```

## 对付过拟合

神经网络参数多，很容易过拟合。常用手段：

| 方法 | 做法 |
| --- | --- |
| 更多数据 / 数据增强 | 例如把图片随机平移、旋转、翻转，相当于免费增加样本 |
| L2 正则化（权重衰减） | 损失加上 `λ·Σw²`，让权重保持较小 |
| Dropout | 训练时每一步随机“关掉”一部分神经元，迫使网络不依赖个别神经元 |
| 早停（Early Stopping） | 验证集损失不再下降时就停止训练 |
| 批归一化（BatchNorm） | 把每层的输出标准化，训练更稳定，也有一定正则化效果 |

Dropout 的实现只有几行：

```python try
import numpy as np

rng = np.random.default_rng(0)
H = rng.random((3, 8)).round(2)        # 某个隐藏层的输出
keep = 0.5
mask = rng.random(H.shape) < keep      # 每个神经元以 50% 的概率保留
H_drop = H * mask / keep               # 除以 keep，保持输出的期望不变
print("原始：\n", H)
print("Dropout 后：\n", H_drop.round(2))
```

Dropout 只在**训练**时使用，预测时所有神经元都参与工作。

早停的效果可以从验证集损失曲线上直接看出来：

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_digits
from sklearn.neural_network import MLPClassifier

X, y = load_digits(return_X_y=True)
mlp = MLPClassifier(hidden_layer_sizes=(64,), early_stopping=True, validation_fraction=0.2,
                    n_iter_no_change=10, max_iter=500, random_state=0).fit(X / 16.0, y)
print("实际训练轮数：", mlp.n_iter_, "（上限 500）")
print("最佳验证准确率：", round(mlp.best_validation_score_, 3))

plt.figure(figsize=(5.5, 3))
plt.plot(mlp.validation_scores_)
plt.xlabel("epoch")
plt.ylabel("validation accuracy")
plt.title("Early stopping")
plt.show()
```

## 小结

- 朴素梯度下降在狭长山谷中会震荡、前进缓慢。
- 动量利用惯性加速；Adam 结合动量和自适应步长，是最常用的默认选择。
- 学习率调度：先大后小，大模型常配合预热。
- 防止过拟合：数据增强、L2 正则化、Dropout、早停、批归一化。

## 扩展阅读

- [动手学深度学习：动量法](https://zh.d2l.ai/chapter_optimization/momentum.html)：从狭长山谷里来回震荡的例子出发，讲清动量为什么能抑制震荡、加快收敛。
- [Why Momentum Really Works](https://distill.pub/2017/momentum/)（英文）：Distill 上的交互式长文，可以拖动学习率和动量参数，实时观察收敛路线的变化。
- [动手学深度学习：Adam 与 AdamW](https://zh.d2l.ai/chapter_optimization/adam.html)：推导 Adam 的一阶、二阶矩估计和偏差校正，并介绍大模型常用的 AdamW。
- [动手学深度学习：学习率调度](https://zh.d2l.ai/chapter_optimization/lr-scheduler.html)：介绍阶梯衰减、余弦退火和预热等调度策略，并用实验比较它们的效果。
- [动手学深度学习：暂退法（Dropout）](https://zh.d2l.ai/chapter_multilayer-perceptrons/dropout.html)：讲 Dropout 的动机和实现细节，解释为什么训练时要除以保留概率、预测时要关掉。
