---
title: KNN、决策树与随机森林
---
# KNN、决策树与随机森林

这一章学三种思路完全不同的模型：**看邻居**（KNN）、**问问题**（决策树）和**集体投票**（随机森林）。它们都能处理非线性的问题。

## K 近邻（KNN）：近朱者赤

KNN 的思想非常朴素：要判断一个新样本属于哪类，就找出训练集中**离它最近的 K 个样本**，让它们投票。

它甚至不需要“训练”，只是把训练数据记下来。我们先手写一个：

```python try
import numpy as np
from collections import Counter

X_train = np.array([[1, 1], [1, 2], [2, 1], [6, 5], [7, 7], [6, 6]], dtype=float)
y_train = np.array(["A", "A", "A", "B", "B", "B"])


def knn_predict(x, k=3):
    distances = np.linalg.norm(X_train - x, axis=1)    # 到每个训练样本的距离
    nearest = np.argsort(distances)[:k]                 # 最近的 k 个的下标
    return Counter(y_train[nearest]).most_common(1)[0][0]


for point in [[2, 2], [5, 6], [4, 4]]:
    print(point, "→", knn_predict(np.array(point, dtype=float)))
```

用 sklearn 只需几行。注意 KNN 依赖**距离**，特征的单位不同会严重影响结果，所以一般要先标准化：

```python try
from sklearn.datasets import load_wine
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_wine(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=0, stratify=y)

raw = KNeighborsClassifier(n_neighbors=5).fit(X_train, y_train)
scaled = make_pipeline(StandardScaler(), KNeighborsClassifier(n_neighbors=5)).fit(X_train, y_train)
print("不标准化：", round(raw.score(X_test, y_test), 3))
print("标准化后：", round(scaled.score(X_test, y_test), 3))
print("各特征的范围差别：", X.min(axis=0).round(1)[:5], "...", X.max(axis=0).round(1)[-2:])
```

葡萄酒数据集里，“脯氨酸”这个特征的数值上千，而其他特征大多在 0~10 之间。不标准化时，距离几乎只由脯氨酸决定。

`K` 怎么选？K 太小，容易被个别“噪声邻居”带偏（过拟合）；K 太大，边界过于平滑（欠拟合）。通常用交叉验证来选。

## 决策树：二十个问题

**决策树**像玩“猜猜我是谁”：每一步问一个是非题（“花瓣长度 ≤ 2.45 吗？”），根据回答走向不同分支，直到得出结论。

```python try
from sklearn.datasets import load_iris
from sklearn.tree import DecisionTreeClassifier, export_text

iris = load_iris()
tree = DecisionTreeClassifier(max_depth=2, random_state=0).fit(iris.data, iris.target)
print(export_text(tree, feature_names=list(iris.feature_names)))
```

决策树最大的优点是**可解释**：每个预测都能说清“因为满足了哪些条件”。它也不需要标准化，因为每次只拿一个特征和阈值比较。

```python try
import matplotlib.pyplot as plt
from sklearn.datasets import load_iris
from sklearn.tree import DecisionTreeClassifier, plot_tree

iris = load_iris()
tree = DecisionTreeClassifier(max_depth=3, random_state=0).fit(iris.data, iris.target)
plt.figure(figsize=(10, 5))
plot_tree(tree, feature_names=iris.feature_names, class_names=list(iris.target_names),
          filled=True, fontsize=7)
plt.show()
```

决策树每次选择“把数据分得最纯”的问题，衡量纯度的指标叫**基尼不纯度**或**信息熵**。

决策树的缺点是**容易过拟合**：不限制深度时，它会一直分下去，直到把每个训练样本都“背”下来。

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = load_breast_cancer(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=0, stratify=y)
for depth in [1, 3, 5, None]:
    tree = DecisionTreeClassifier(max_depth=depth, random_state=0).fit(X_train, y_train)
    print(f"max_depth={str(depth):<4} 训练集 {tree.score(X_train, y_train):.3f}  测试集 {tree.score(X_test, y_test):.3f}")
```

不限深度时训练集准确率达到 100%，但测试集反而不是最高：这就是过拟合。`max_depth`、`min_samples_leaf` 等参数可以限制树的复杂度。

## 随机森林：三个臭皮匠

单棵树不稳定，那就种一片森林。**随机森林**训练很多棵决策树，每棵树：

1. 用**随机抽取**的一部分样本训练（有放回抽样）；
2. 每次分裂时只考虑**随机挑选**的一部分特征。

预测时，所有树投票。每棵树各有偏差，但错误方向不同，投票后相互抵消，整体更准、更稳。这种“组合多个模型”的方法叫**集成学习**。

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier

X, y = load_breast_cancer(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(X, y, random_state=0, stratify=y)

tree = DecisionTreeClassifier(random_state=0).fit(X_train, y_train)
forest = RandomForestClassifier(n_estimators=200, random_state=0).fit(X_train, y_train)
print("单棵决策树：", round(tree.score(X_test, y_test), 3))
print("随机森林：  ", round(forest.score(X_test, y_test), 3))
```

随机森林还能告诉我们**哪些特征最重要**：

```python try
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier

data = load_breast_cancer()
forest = RandomForestClassifier(n_estimators=200, random_state=0).fit(data.data, data.target)
importance = pd.Series(forest.feature_importances_, index=data.feature_names).sort_values()

importance.tail(8).plot.barh(figsize=(6, 3.5), color="#056de8")
plt.title("Top 8 feature importances")
plt.tight_layout()
plt.show()
```

## 怎么选

| 模型 | 优点 | 缺点 | 需要标准化 |
| --- | --- | --- | --- |
| 逻辑回归 | 快、可解释、输出概率可靠 | 只能画直线边界 | 建议 |
| KNN | 简单直观，无需训练 | 预测慢，怕高维和尺度不一 | 需要 |
| 决策树 | 可解释，能处理非线性 | 容易过拟合，不稳定 | 不需要 |
| 随机森林 | 准确、稳健，开箱即用 | 较慢，可解释性下降 | 不需要 |

实践中，表格数据常先用逻辑回归做**基线**，再试随机森林等更强的模型（工业界还常用 XGBoost、LightGBM 等梯度提升树）。

## 小结

- KNN 找最近的 K 个邻居投票，依赖距离，必须先标准化。
- 决策树逐步提问分类，可解释但容易过拟合，用 `max_depth` 等参数限制。
- 随机森林让很多棵随机化的树投票，更准更稳，并能给出特征重要性。

## 扩展阅读

- [Nearest Neighbors Classification](https://scikit-learn.org/stable/modules/neighbors.html#nearest-neighbors-classification)（英文）：官方文档讲 KNN 分类的原理、K 和距离权重怎么选，还配有不同参数下的决策边界图。
- [决策树](https://developers.google.com/machine-learning/decision-forests/decision-trees?hl=zh-cn)：Google 决策森林课程，图解决策树怎样一步步提问，以及怎样挑出最好的划分条件。
- [Decision Trees](https://scikit-learn.org/stable/modules/tree.html)（英文）：官方文档总结决策树的优缺点、基尼系数和熵等划分标准，以及限制深度等防过拟合的参数。
- [随机森林](https://developers.google.com/machine-learning/decision-forests/random-forests?hl=zh-cn)：讲随机森林怎样靠有放回抽样和随机挑特征，让许多棵不同的树一起投票。
- [Random forests](https://scikit-learn.org/stable/modules/ensemble.html#random-forests-and-other-randomized-tree-ensembles)（英文）：官方文档说明 RandomForestClassifier 的关键参数、并行训练和特征重要性的计算方法。
