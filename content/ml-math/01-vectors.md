---
title: 向量与相似度
---
# 向量与相似度

机器学习里的数据几乎都表示成**向量**。一位同学的身高、体重、年龄可以写成向量 `[170, 65, 19]`；一张 8×8 的图片可以展平成 64 个数字组成的向量；大模型里的一个词，也是一个几百维的向量。

本关不推公式，而是**用 NumPy 把数学“算出来”**。你会发现，每个数学概念都对应一两行代码。

## 向量就是一组有序的数

在 NumPy 里，向量就是一维数组。两个向量可以相加、数乘，规则都是**逐元素**的：

```python try
import numpy as np

a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 0.0, -1.0])

print("a + b =", a + b)
print("a - b =", a - b)
print("2 * a =", 2 * a)
print("维度：", a.shape[0])
```

几何上，二维向量 `[3, 4]` 可以看成从原点指向点 (3, 4) 的箭头。向量加法就是“首尾相接”地走两段路。

```python try
import matplotlib.pyplot as plt

a = [3, 1]
b = [1, 2]
s = [a[0] + b[0], a[1] + b[1]]

plt.figure(figsize=(4, 4))
plt.quiver(0, 0, *a, angles="xy", scale_units="xy", scale=1, color="#056de8", label="a")
plt.quiver(*a, *b, angles="xy", scale_units="xy", scale=1, color="#0f9d8a", label="b")
plt.quiver(0, 0, *s, angles="xy", scale_units="xy", scale=1, color="#e8453c", label="a + b")
plt.xlim(0, 5)
plt.ylim(0, 4)
plt.grid(alpha=0.3)
plt.legend()
plt.title("Vector addition")
plt.show()
```

## 长度（范数）

向量的长度叫**范数**。最常用的是 L2 范数，也就是勾股定理：`‖a‖ = √(a₁² + a₂² + … + aₙ²)`。

```python try
import numpy as np

a = np.array([3.0, 4.0])
print(np.sqrt((a ** 2).sum()))      # 按定义计算
print(np.linalg.norm(a))            # NumPy 提供的函数

b = np.array([1.0, 1.0])
print("两点之间的距离：", np.linalg.norm(a - b))
```

**两点间的距离 = 差向量的长度**。后面要学的 KNN（K 近邻）算法，就是靠这个距离找“最像”的样本。

## 点积

两个向量对应元素相乘再求和，叫**点积**（内积）：`a · b = a₁b₁ + a₂b₂ + … + aₙbₙ`。

```python try
import numpy as np

a = np.array([1.0, 2.0, 3.0])
b = np.array([4.0, 5.0, 6.0])
print((a * b).sum())     # 1*4 + 2*5 + 3*6
print(np.dot(a, b))
print(a @ b)             # 推荐写法
```

点积在机器学习里无处不在。线性模型的预测就是**特征向量和权重向量的点积**再加一个偏置：

```python try
import numpy as np

x = np.array([120.0, 3.0, 10.0])   # 房屋：面积、卧室数、房龄
w = np.array([0.8, 5.0, -1.2])     # 每个特征的权重（模型学到的）
b = 20.0                           # 偏置
price = x @ w + b
print("预测房价（万元）：", price)
```

权重为正，表示这个特征越大、预测值越大；权重为负则相反（房龄越大，价格越低）。

## 余弦相似度

点积还能衡量两个向量**方向**有多接近：

`cos θ = (a · b) / (‖a‖ ‖b‖)`

结果在 -1 到 1 之间：1 表示方向完全相同，0 表示垂直（不相关），-1 表示方向相反。

```python try
import numpy as np


def cosine(a, b):
    return a @ b / (np.linalg.norm(a) * np.linalg.norm(b))


# 用“出现次数”表示三篇文章：[篮球, 比赛, 股票, 基金]
sport1 = np.array([5, 3, 0, 0])
sport2 = np.array([2, 4, 0, 1])
money = np.array([0, 1, 6, 4])

print("体育1 vs 体育2：", round(cosine(sport1, sport2), 3))
print("体育1 vs 财经： ", round(cosine(sport1, money), 3))
print("同方向不同长度：", cosine(np.array([1, 2]), np.array([10, 20])))
```

余弦相似度只看方向、不看长短，所以很适合比较文本。大模型的“向量检索”（RAG）也是用它来找和问题最相关的资料。

## 小结

- 向量是一组有序的数，加法和数乘都逐元素进行。
- 范数是向量的长度；两点间距离 = 差向量的范数。
- 点积 `a @ b` 是线性模型预测的核心。
- 余弦相似度衡量方向是否一致，常用于文本和向量检索。

## 扩展阅读

- [Vectors](https://www.3blue1brown.com/lessons/vectors)（英文）：3Blue1Brown《线性代数的本质》第一集，用动画讲向量是什么、加法和数乘的几何意义。
- [Dot products and duality](https://www.3blue1brown.com/lessons/dot-products)（英文）：3Blue1Brown 讲点积，用投影直观解释点积为什么能衡量两个向量方向是否一致。
- [动手学深度学习：范数](https://zh.d2l.ai/chapter_preliminaries/linear-algebra.html#sec-lin-algebra-norms)：讲向量长度、夹角以及 L1、L2 范数，并给出代码，正好接上本章的范数和距离。
- [衡量嵌入的相似度](https://developers.google.com/machine-learning/clustering/dnn-clustering/supervised-similarity?hl=zh-cn)：Google 机器学习课程，对比欧氏距离、余弦和点积三种相似度，并说明各自适用的场景。
