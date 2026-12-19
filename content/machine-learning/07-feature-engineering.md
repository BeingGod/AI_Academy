---
title: 特征工程与流水线
---
# 特征工程与流水线

业内有句话：“数据和特征决定了机器学习的上限，模型和算法只是逼近这个上限。”**特征工程**就是把原始数据加工成模型能用、好用的特征。

真实数据通常有三个问题：**数值范围差别大**、**有文字类别**、**有缺失值**。sklearn 的模型只接受没有缺失的数字矩阵，所以必须先处理。

## 数值特征：缩放

```python try
import numpy as np
from sklearn.preprocessing import StandardScaler, MinMaxScaler

X = np.array([[25, 3000.0],
              [35, 8000.0],
              [45, 15000.0],
              [55, 6000.0]])          # 年龄、月收入

print("标准化（均值 0，标准差 1）：\n", StandardScaler().fit_transform(X).round(2))
print("归一化（缩放到 0~1）：\n", MinMaxScaler().fit_transform(X).round(2))
```

逻辑回归、KNN、KMeans、神经网络等依赖距离或梯度的模型需要缩放；决策树和随机森林不需要。

## 类别特征：独热编码

“城市 = 北京/上海/广州”这样的文字不能直接计算。如果编成 0、1、2，模型会误以为“广州 > 上海 > 北京”。正确做法是**独热编码**（One-Hot）：每个类别变成一列 0/1。

```python try
import pandas as pd
from sklearn.preprocessing import OneHotEncoder

df = pd.DataFrame({"city": ["北京", "上海", "广州", "上海"], "size": ["S", "M", "L", "M"]})
print(pd.get_dummies(df, dtype=int))                # Pandas 的写法，适合探索数据

enc = OneHotEncoder(handle_unknown="ignore", sparse_output=False)
enc.fit(df)
print(enc.get_feature_names_out())
print(enc.transform(pd.DataFrame({"city": ["深圳"], "size": ["M"]})))   # 没见过的“深圳”编码为全 0
```

建模时推荐用 `OneHotEncoder`：它会**记住训练时见过的类别**，`handle_unknown="ignore"` 让新类别不会导致报错。

## 缺失值：填补

```python try
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer

df = pd.DataFrame({"age": [20, np.nan, 35, 40, np.nan], "income": [3000, 5000, np.nan, 9000, 4000]})
print(df.isna().sum())

imp = SimpleImputer(strategy="median")
print(imp.fit_transform(df))
print("用来填补的中位数：", imp.statistics_)
```

`strategy` 可以是 `mean`（均值）、`median`（中位数，不受异常值影响）、`most_frequent`（众数，也适用于类别列）或 `constant`（固定值）。

## 数据泄漏：最隐蔽的错误

缩放、填补用到的均值、中位数等统计量，**只能从训练集计算**，再套用到测试集上。如果先对全部数据做预处理再划分，测试集的信息就“泄漏”进了训练过程，评估结果会虚高。

```python
# ✗ 错误：先用全部数据拟合缩放器，再划分
X_scaled = StandardScaler().fit_transform(X)
X_train, X_test = train_test_split(X_scaled)

# ✓ 正确：只在训练集上 fit，测试集只做 transform
scaler = StandardScaler().fit(X_train)
X_train_s, X_test_s = scaler.transform(X_train), scaler.transform(X_test)
```

手动管理很容易出错，所以要用**流水线**。

## Pipeline：把步骤串起来

`Pipeline` 把预处理和模型串成一个整体，它本身也有 `fit` 和 `predict`。调用 `fit` 时每一步都只在训练数据上拟合；交叉验证时，每一折也会自动重新拟合，从根本上避免泄漏。

```python try
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True)

pipe = Pipeline([
    ("scale", StandardScaler()),
    ("model", LogisticRegression()),
])
print("交叉验证准确率：", cross_val_score(pipe, X, y, cv=5).mean().round(3))
print(pipe.named_steps)
```

`make_pipeline(StandardScaler(), LogisticRegression())` 是简写，会自动给每一步命名。

## ColumnTransformer：不同的列不同处理

表格里数值列和类别列要分别处理。`ColumnTransformer`（简写 `make_column_transformer`）按列分派，然后把结果拼在一起：

```python try
import numpy as np
import pandas as pd
from sklearn.compose import make_column_transformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

df = pd.DataFrame({
    "area": [50, 80, np.nan, 120],
    "rooms": [1, 2, 3, np.nan],
    "district": ["东区", "西区", "东区", np.nan],
})

numeric = make_pipeline(SimpleImputer(strategy="median"), StandardScaler())
categorical = make_pipeline(SimpleImputer(strategy="most_frequent"), OneHotEncoder(handle_unknown="ignore"))
pre = make_column_transformer(
    (numeric, ["area", "rooms"]),
    (categorical, ["district"]),
)
print(pre.fit_transform(df).round(2))
print(pre.get_feature_names_out())
```

## 完整示例：租房价格预测

把所有环节组合起来：原始 DataFrame 直接进入流水线，缺失值、类别、缩放全部自动处理。

```python try
import numpy as np
import pandas as pd
from sklearn.compose import make_column_transformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import Ridge
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

rng = np.random.default_rng(0)
n = 400
df = pd.DataFrame({
    "area": rng.uniform(20, 120, n).round(),
    "floor": rng.integers(1, 30, n).astype(float),
    "district": rng.choice(["center", "east", "west", "suburb"], n),
    "furnished": rng.choice(["yes", "no"], n),
})
bonus = df["district"].map({"center": 3000, "east": 1500, "west": 1200, "suburb": 0})
df["rent"] = 60 * df["area"] + 20 * df["floor"] + bonus + np.where(df["furnished"] == "yes", 500, 0) + rng.normal(0, 400, n)
df.loc[rng.random(n) < 0.1, "floor"] = np.nan          # 人为制造缺失值

X, y = df.drop(columns="rent"), df["rent"]
pre = make_column_transformer(
    (make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), ["area", "floor"]),
    (OneHotEncoder(handle_unknown="ignore"), ["district", "furnished"]),
)
for model in [Ridge(), RandomForestRegressor(n_estimators=100, random_state=0)]:
    pipe = make_pipeline(pre, model)
    r2 = cross_val_score(pipe, X, y, cv=5, scoring="r2").mean()
    print(f"{type(model).__name__:<22} R² = {r2:.3f}")

only_numeric = make_pipeline(SimpleImputer(), Ridge())
print(f"{'只用数值特征':<16} R² = {cross_val_score(only_numeric, X[['area', 'floor']], y, cv=5).mean():.3f}")
```

加入区域和装修两个类别特征后，R² 明显提升。好特征带来的提升，往往比换一个更复杂的模型还大。

## 构造新特征

利用领域知识构造新特征，也是特征工程的重要部分：

```python try
import pandas as pd

orders = pd.DataFrame({
    "time": pd.to_datetime(["2024-03-01 09:15", "2024-03-02 21:40", "2024-03-09 13:05"]),
    "total": [120.0, 89.5, 300.0],
    "items": [3, 1, 6],
})
orders["hour"] = orders["time"].dt.hour                    # 下单时段
orders["weekend"] = orders["time"].dt.dayofweek >= 5       # 是否周末
orders["avg_price"] = orders["total"] / orders["items"]    # 客单价
print(orders)
```

## 小结

- 数值特征：缩放（`StandardScaler`、`MinMaxScaler`）。
- 类别特征：独热编码（`OneHotEncoder(handle_unknown="ignore")`）。
- 缺失值：填补（`SimpleImputer`）。
- 预处理只能在训练集上 `fit`，用 `Pipeline` 和 `ColumnTransformer` 避免数据泄漏。
- 好的特征往往比复杂的模型更重要。

## 扩展阅读

- [数值数据：标准化](https://developers.google.com/machine-learning/crash-course/numerical-data/normalization?hl=zh-cn)：Google 速成课程讲为什么要缩放特征，以及线性缩放、Z 分数缩放等方法各适合什么数据。
- [分类数据：词汇和独热编码](https://developers.google.com/machine-learning/crash-course/categorical-data/one-hot-encoding?hl=zh-cn)：讲怎样把类别特征变成模型能用的数字，说明独热编码为什么比直接编号更合理。
- [Preprocessing data](https://scikit-learn.org/stable/modules/preprocessing.html#standardization-or-mean-removal-and-variance-scaling)（英文）：官方文档系统介绍 StandardScaler、MinMaxScaler、OneHotEncoder 等预处理工具的用法。
- [Pipelines and composite estimators](https://scikit-learn.org/stable/modules/compose.html)（英文）：官方文档讲 Pipeline 怎样串起各个步骤、ColumnTransformer 怎样按列分别处理。
- [Common pitfalls: Data leakage](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage)（英文）：官方专门讲数据泄漏，对照给出错误和正确的写法，看完就明白为什么一定要用流水线。
