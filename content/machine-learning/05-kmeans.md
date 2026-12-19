---
title: KMeans 聚类
---
# KMeans 聚类

前面的模型都需要标签。可现实中，大量数据**没有标签**：电商有几百万用户的购买记录，却没人告诉你他们分属哪几类。**聚类**就是让算法自己把相似的样本归成一组，属于**无监督学习**。

## KMeans 算法

KMeans 把数据分成 K 个簇，每个簇用一个**中心点**代表。算法只有两步，反复交替：

1. **分配**：每个点归到离它最近的中心；
2. **更新**：把每个中心移到它所属的点的平均位置。

直到中心不再移动。我们用 NumPy 手写一遍：

```python try
import numpy as np

rng = np.random.default_rng(0)
X = np.vstack([rng.normal([0, 0], 0.6, (50, 2)),
               rng.normal([4, 4], 0.6, (50, 2)),
               rng.normal([0, 5], 0.6, (50, 2))])

k = 3
centers = X[rng.choice(len(X), k, replace=False)]      # 随机选 3 个点作为初始中心
for step in range(10):
    dist = np.linalg.norm(X[:, None, :] - centers[None, :, :], axis=2)   # (150, 3) 距离矩阵
    labels = dist.argmin(axis=1)                                         # 1. 分配
    new_centers = np.array([X[labels == j].mean(axis=0) for j in range(k)])  # 2. 更新
    moved = np.linalg.norm(new_centers - centers)
    centers = new_centers
    print(f"第 {step + 1} 轮，中心移动了 {moved:.4f}")
    if moved < 1e-6:
        break
print("最终中心：\n", centers.round(2))
```

## 用 sklearn

```python try
import numpy as np
import matplotlib.pyplot as plt
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs

X, _ = make_blobs(n_samples=300, centers=4, cluster_std=0.9, random_state=7)
km = KMeans(n_clusters=4, n_init=10, random_state=0).fit(X)

plt.figure(figsize=(5, 4))
plt.scatter(X[:, 0], X[:, 1], c=km.labels_, cmap="tab10", s=14)
plt.scatter(*km.cluster_centers_.T, c="black", marker="x", s=120)
plt.title("KMeans, k = 4")
plt.show()
print("每个簇的样本数：", np.bincount(km.labels_))
print("惯性（簇内距离平方和）：", round(km.inertia_, 1))
```

`labels_` 是每个点所属的簇编号，`cluster_centers_` 是中心坐标。`n_init=10` 表示用不同的初始中心跑 10 次，取最好的一次，因为 KMeans 的结果和初始中心有关。

## K 怎么选：肘部法则

KMeans 需要事先指定 K。一个常用方法是**肘部法则**：画出不同 K 对应的**惯性**（每个点到其中心的距离平方和）。K 越大惯性越小，但下降到某个点后会明显变缓，那个“拐弯”的地方就是合适的 K。

```python try
import matplotlib.pyplot as plt
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs

X, _ = make_blobs(n_samples=300, centers=4, cluster_std=0.9, random_state=7)
ks = range(1, 9)
inertias = [KMeans(n_clusters=k, n_init=10, random_state=0).fit(X).inertia_ for k in ks]

plt.figure(figsize=(5, 3.5))
plt.plot(ks, inertias, "o-")
plt.xlabel("k")
plt.ylabel("inertia")
plt.title("Elbow method")
plt.show()
```

另一个指标是**轮廓系数**（silhouette score），取值 -1 到 1，越大说明簇内越紧密、簇间越分开：

```python try
from sklearn.cluster import KMeans
from sklearn.datasets import make_blobs
from sklearn.metrics import silhouette_score

X, _ = make_blobs(n_samples=300, centers=4, cluster_std=0.9, random_state=7)
for k in range(2, 7):
    labels = KMeans(n_clusters=k, n_init=10, random_state=0).fit_predict(X)
    print(f"k = {k}，轮廓系数 = {silhouette_score(X, labels):.3f}")
```

## 实例：客户分群

一家商店有客户的年消费额和到店次数。先**标准化**（KMeans 也依赖距离），再聚类，最后看看每一群的特点：

```python try
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler

rng = np.random.default_rng(3)
df = pd.DataFrame({
    "spend": np.concatenate([rng.normal(500, 150, 60), rng.normal(3000, 500, 30), rng.normal(1500, 300, 40)]),
    "visits": np.concatenate([rng.normal(3, 1, 60), rng.normal(25, 5, 30), rng.normal(6, 2, 40)]),
}).clip(lower=0)

X = StandardScaler().fit_transform(df)
df["group"] = KMeans(n_clusters=3, n_init=10, random_state=0).fit_predict(X)
print(df.groupby("group").agg(人数=("spend", "size"), 平均消费=("spend", "mean"), 平均到店=("visits", "mean")).round(1))
```

有了分群，就可以给“高消费常客”发会员福利，给“低频客户”推送优惠券。注意：聚类只给出编号，**每一群代表什么，需要人来解读**。

## KMeans 的局限

- 需要事先指定 K；
- 假设簇大致是“圆形”且大小相近，对月牙形、环形等形状无能为力；
- 对异常值和特征尺度敏感。

```python try
import matplotlib.pyplot as plt
from sklearn.cluster import KMeans
from sklearn.datasets import make_moons

X, _ = make_moons(n_samples=300, noise=0.06, random_state=0)
labels = KMeans(n_clusters=2, n_init=10, random_state=0).fit_predict(X)
plt.figure(figsize=(5, 3.2))
plt.scatter(X[:, 0], X[:, 1], c=labels, cmap="coolwarm", s=12)
plt.title("KMeans fails on moon-shaped clusters")
plt.show()
```

遇到这类数据，可以改用 DBSCAN 等基于密度的聚类方法。

## 小结

- 聚类是无监督学习，把相似的样本分到同一组。
- KMeans 反复执行“分配到最近中心 → 更新中心”。
- 用肘部法则或轮廓系数选择 K；聚类前要标准化。
- KMeans 适合大致呈圆形的簇，结果需要人来解读。

## 扩展阅读

- [什么是 k-means 聚类？](https://developers.google.com/machine-learning/clustering/kmeans/overview?hl=zh-cn)：Google 聚类课程，图解 k-means 的“分配—更新”步骤，后续小节还讲了怎样选 k。
- [K-means](https://scikit-learn.org/stable/modules/clustering.html#k-means)（英文）：官方文档讲 KMeans 的目标函数、k-means++ 初始化和 n_init 参数，解释结果为何依赖初始中心。
- [Selecting the number of clusters with silhouette analysis on KMeans clustering](https://scikit-learn.org/stable/auto_examples/cluster/plot_kmeans_silhouette_analysis.html)（英文）：官方示例用轮廓图比较不同 k 的聚类效果，比只看一个平均分更直观。
- [Demonstration of k-means assumptions](https://scikit-learn.org/stable/auto_examples/cluster/plot_kmeans_assumptions.html)（英文）：官方示例展示 k-means 在簇形状拉长、大小不一时怎样出错，呼应本章“局限”一节。
- [DBSCAN](https://scikit-learn.org/stable/modules/clustering.html#dbscan)（英文）：官方文档介绍基于密度的 DBSCAN 聚类，能处理月牙形这类 k-means 搞不定的数据。
