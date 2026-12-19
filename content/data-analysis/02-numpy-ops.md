---
title: 向量化运算与广播
---
# 向量化运算与广播

## 向量化：告别循环

NumPy 数组的运算是**逐元素**进行的，不需要写 `for` 循环。这叫**向量化**，代码更短，速度也快几十倍。

```python try
import numpy as np

prices = np.array([10.0, 25.5, 8.0])
counts = np.array([3, 2, 10])

print(prices * counts)          # 逐元素相乘
print(prices * 0.9)             # 每个价格打九折
print((prices * counts).sum())  # 总金额
print(np.sqrt(np.array([1, 4, 9])))
```

对比一下普通列表：`[1, 2] * 2` 得到的是 `[1, 2, 1, 2]`（重复），而 `np.array([1, 2]) * 2` 得到 `[2, 4]`。

```python try
import time
import numpy as np

data = list(range(1_000_000))
arr = np.arange(1_000_000)

t = time.perf_counter()
s1 = sum(x * x for x in data)
print("Python 循环：", round((time.perf_counter() - t) * 1000), "毫秒")

t = time.perf_counter()
s2 = int((arr * arr).sum())
print("NumPy 向量化：", round((time.perf_counter() - t) * 1000), "毫秒")
print(s1 == s2)
```

## 聚合函数

```python try
import numpy as np

m = np.array([[80, 90, 70],
              [60, 75, 95]])
print(m.sum(), m.mean(), m.max(), m.std())
print(m.mean(axis=0))     # 沿着行的方向压缩：每一列的平均
print(m.mean(axis=1))     # 每一行的平均
print(m.argmax(axis=1))   # 每一行最大值的位置
```

`axis` 容易混淆，记住：**`axis=0` 是把行“压扁”，结果是每列一个值；`axis=1` 是把列“压扁”，结果是每行一个值**。

## 广播

形状不同的数组做运算时，NumPy 会自动把较小的数组“扩展”成匹配的形状，这叫**广播**（broadcasting）。

```python try
import numpy as np

scores = np.array([[80, 90, 70],
                   [60, 75, 95]])        # 形状 (2, 3)
bonus = np.array([5, 0, 2])              # 形状 (3,)，每门课不同的加分
print(scores + bonus)                    # bonus 被广播到每一行

col = np.array([[1], [10]])              # 形状 (2, 1)
print(scores * col)                      # 每一行乘以不同的数
```

广播规则：从**最后一维**开始比较，两个维度相等、或其中一个是 1，就可以广播。

一个经典用法是**标准化**：让每一列（每个特征）的平均值为 0、标准差为 1。这是机器学习中最常见的预处理步骤之一。

```python try
import numpy as np

X = np.array([[170, 65],
              [160, 50],
              [180, 80]], dtype=float)   # 身高、体重
mean = X.mean(axis=0)
std = X.std(axis=0)
X_scaled = (X - mean) / std              # 广播：每一行都减去同一组均值
print(X_scaled.round(3))
print(X_scaled.mean(axis=0).round(3), X_scaled.std(axis=0))
```

## 矩阵乘法

`*` 是逐元素相乘，矩阵乘法要用 `@`（或 `np.dot`）。神经网络的每一层本质上就是一次矩阵乘法。

```python try
import numpy as np

X = np.array([[1, 2],
              [3, 4],
              [5, 6]])          # 3 个样本，每个 2 个特征
w = np.array([0.5, -1.0])       # 每个特征的权重
b = 2.0
print(X @ w + b)                # 一次算出 3 个样本的预测值

A = np.array([[1, 2], [3, 4]])
print(A * A)                    # 逐元素
print(A @ A)                    # 矩阵乘法
```

`(m, n) @ (n, k)` 的结果形状是 `(m, k)`，中间的维度必须相等。

## 小结

- 数组运算是逐元素的，用向量化代替循环。
- `sum/mean/max/std` 等聚合函数可以指定 `axis`。
- 广播让不同形状的数组可以直接运算，常用于标准化。
- `@` 是矩阵乘法，`*` 是逐元素乘法。

## 扩展阅读

- [NumPy quickstart：Basic operations](https://numpy.org/doc/stable/user/quickstart.html#basic-operations)（英文）：官方快速入门的运算部分，逐元素运算、按 axis 聚合和 `@` 矩阵乘法都有示例。
- [Broadcasting](https://numpy.org/doc/stable/user/basics.broadcasting.html)（英文）：官方广播机制说明，用图示讲清两个形状什么时候能运算，是理解广播最权威的资料。
- [NumPy 广播(Broadcast)](https://www.runoob.com/numpy/numpy-broadcast.html)：菜鸟教程的中文讲解，用简单例子和规则列表说明广播，适合作为中文补充。
- [numpy.matmul](https://numpy.org/doc/stable/reference/generated/numpy.matmul.html)（英文）：`@` 运算符背后的函数文档，说明不同维度数组相乘时的形状规则。
