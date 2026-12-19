---
title: Matplotlib 数据可视化
---
# Matplotlib 数据可视化

一图胜千言。**Matplotlib** 是 Python 最基础的绘图库。在本站运行代码时，调用 `plt.show()` 后图片会显示在输出区域。

> 在线运行环境没有中文字体，所以本章图表里的标题和坐标轴标签都使用英文。在你自己的电脑上，可以配置中文字体后使用中文。

## 折线图

```python try
import matplotlib.pyplot as plt

months = [1, 2, 3, 4, 5, 6]
sales = [120, 135, 128, 160, 172, 190]

plt.figure(figsize=(6, 3.5))
plt.plot(months, sales, marker="o", label="Sales")
plt.title("Monthly Sales")
plt.xlabel("Month")
plt.ylabel("Amount")
plt.legend()
plt.grid(alpha=0.3)
plt.show()
```

折线图适合展示**随时间变化的趋势**，比如训练模型时损失（loss）随轮次下降的曲线。

## 柱状图

```python try
import matplotlib.pyplot as plt

classes = ["Class 1", "Class 2", "Class 3"]
avg = [82.5, 76.0, 88.3]

plt.figure(figsize=(5, 3.5))
plt.bar(classes, avg, color=["#056de8", "#5aa0f2", "#9cc6f7"])
plt.title("Average Score")
plt.ylim(0, 100)
plt.show()
```

柱状图适合**比较不同类别的数值**。

## 直方图

```python try
import numpy as np
import matplotlib.pyplot as plt

rng = np.random.default_rng(0)
heights = rng.normal(170, 7, size=1000)

plt.figure(figsize=(6, 3.5))
plt.hist(heights, bins=30, color="#056de8", edgecolor="white")
plt.title("Height Distribution")
plt.xlabel("cm")
plt.show()
```

直方图展示**数据的分布**：集中在哪里、是否对称、有没有长尾。

## 散点图

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_iris

iris = load_iris()
X, y = iris.data, iris.target

plt.figure(figsize=(6, 4))
for label, name in enumerate(iris.target_names):
    part = X[y == label]
    plt.scatter(part[:, 2], part[:, 3], label=name, alpha=0.7)
plt.xlabel("petal length (cm)")
plt.ylabel("petal width (cm)")
plt.legend()
plt.show()
```

散点图展示**两个变量之间的关系**。从图中可以直观地看出三个品种分成了明显的几团——机器学习中的分类和聚类正是要自动找出这样的规律。

## 多个子图

```python try
import numpy as np
import matplotlib.pyplot as plt

x = np.linspace(-5, 5, 200)
fig, axes = plt.subplots(1, 3, figsize=(10, 3))
axes[0].plot(x, 1 / (1 + np.exp(-x)))
axes[0].set_title("Sigmoid")
axes[1].plot(x, np.maximum(0, x))
axes[1].set_title("ReLU")
axes[2].plot(x, np.tanh(x))
axes[2].set_title("Tanh")
for ax in axes:
    ax.grid(alpha=0.3)
plt.tight_layout()
plt.show()
```

这三条曲线是神经网络中常用的**激活函数**，你会在深度学习关卡中再次见到它们。

## 用 Pandas 直接画图

DataFrame 和 Series 自带 `.plot()` 方法，底层就是 Matplotlib：

```python try
import pandas as pd
import matplotlib.pyplot as plt

df = pd.DataFrame({"month": [1, 2, 3, 4], "A": [10, 14, 13, 18], "B": [8, 9, 15, 16]})
df.plot(x="month", y=["A", "B"], kind="line", marker="o", figsize=(6, 3.5), title="Products")
plt.show()
```

## 如何选择图表

| 想表达 | 推荐图表 |
| --- | --- |
| 随时间的趋势 | 折线图 `plot` |
| 类别之间的比较 | 柱状图 `bar` |
| 一个变量的分布 | 直方图 `hist` |
| 两个变量的关系 | 散点图 `scatter` |

## 小结

- `plt.plot/bar/hist/scatter` 分别画折线图、柱状图、直方图和散点图。
- 用 `title`、`xlabel`、`ylabel`、`legend` 让图表信息完整。
- `plt.subplots` 一次画多个子图；Pandas 的 `.plot()` 可以快速出图。

## 扩展阅读

- [Matplotlib 教程](https://www.runoob.com/matplotlib/matplotlib-tutorial.html)：菜鸟教程中文系列，折线图、柱状图、直方图、散点图和子图都有单独小节可查。
- [Pyplot tutorial](https://matplotlib.org/stable/tutorials/pyplot.html)（英文）：Matplotlib 官方 pyplot 教程，从一条折线讲到标题、坐标轴、多图，是本章写法的源头。
- [Create multiple subplots using plt.subplots](https://matplotlib.org/stable/gallery/subplots_axes_and_figures/subplots_demo.html)（英文）：官方示例，展示 plt.subplots 的各种排版和共享坐标轴写法，照着改就能用。
- [Chart visualization](https://pandas.pydata.org/docs/user_guide/visualization.html)（英文）：pandas 官方画图指南，介绍 `.plot()` 能直接画出的各类图表和常用参数。
- [From Data to Viz](https://www.data-to-viz.com/)（英文）：按数据类型一步步引导你选出合适的图表，还会提醒常见误用，正好延伸“如何选择图表”。
