---
title: Pandas 表格入门
---
# Pandas 表格入门

**Pandas** 是处理表格数据的利器，可以看作“用代码操作的 Excel”。它有两种核心数据结构：

- `Series`：带标签的一列数据。
- `DataFrame`：由多列组成的二维表格，每一列是一个 Series。

## 创建 DataFrame

```python try
import pandas as pd

df = pd.DataFrame({
    "name": ["张三", "李四", "王五", "赵六", "钱七"],
    "gender": ["男", "女", "男", "女", "男"],
    "math": [88, 95, 72, 60, 91],
    "english": [76, 89, 85, 70, 64],
})
print(df)
print(df.shape)
print(df.columns.tolist())
```

## 查看数据

```python try
import pandas as pd

df = pd.DataFrame({
    "name": ["张三", "李四", "王五", "赵六", "钱七"],
    "math": [88, 95, 72, 60, 91],
    "english": [76, 89, 85, 70, 64],
})
print(df.head(3))          # 前 3 行
print(df.dtypes)           # 每列的类型
print(df.describe())       # 数值列的统计摘要
```

拿到一份新数据，第一步通常就是 `head()`、`info()`、`describe()` 看一看。

## 选择列和行

```python try
import pandas as pd

df = pd.DataFrame({
    "name": ["张三", "李四", "王五", "赵六"],
    "math": [88, 95, 72, 60],
    "english": [76, 89, 85, 70],
})
print(df["math"])                 # 一列：Series
print(df[["name", "math"]])       # 多列：DataFrame
print(df.loc[1])                  # 按标签取行
print(df.iloc[0:2])               # 按位置取行
print(df.loc[df["math"] > 80, ["name", "math"]])   # 条件 + 指定列
```

- `loc[行标签, 列名]`：按**标签**选择。
- `iloc[行位置, 列位置]`：按**位置**（整数）选择。

## 筛选、新增列和排序

```python try
import pandas as pd

df = pd.DataFrame({
    "name": ["张三", "李四", "王五", "赵六"],
    "math": [88, 95, 72, 60],
    "english": [76, 89, 85, 70],
})
df["total"] = df["math"] + df["english"]           # 新增一列（向量化）
df["level"] = df["total"].apply(lambda t: "优秀" if t >= 170 else "良好")
print(df)

print(df[(df["math"] >= 70) & (df["english"] >= 80)])
print(df.sort_values("total", ascending=False))
```

## 读写 CSV

真实项目里数据多来自 CSV 文件。下面先把表格写成 CSV，再读回来：

```python try
import pandas as pd

df = pd.DataFrame({"city": ["上海", "北京"], "temp": [18.5, 12.0]})
df.to_csv("weather.csv", index=False)
print(open("weather.csv", encoding="utf-8").read())

loaded = pd.read_csv("weather.csv")
print(loaded)
```

## 内置数据集

scikit-learn 自带了一些经典数据集，可以直接转成 DataFrame 来练习。鸢尾花（iris）数据集包含 150 朵花的 4 个测量值和品种：

```python try
import pandas as pd
from sklearn.datasets import load_iris

iris = load_iris(as_frame=True)
df = iris.frame
df["species"] = iris.target_names[iris.target]
print(df.shape)
print(df.head())
print(df["species"].value_counts())
```

## 小结

- `DataFrame` 是表格，`Series` 是一列。
- `head/describe/dtypes` 快速了解数据。
- `df["列"]` 取列，`loc` 按标签、`iloc` 按位置取行；用布尔条件筛选。
- `read_csv/to_csv` 读写 CSV 文件。

## 扩展阅读

- [10 minutes to pandas](https://pandas.pydata.org/docs/user_guide/10min.html)（英文）：pandas 官方十分钟入门，创建、查看、选择、读写数据一条龙，和本章内容几乎一一对应。
- [Pandas 数据结构 – DataFrame](https://www.runoob.com/pandas/pandas-dataframe.html)：菜鸟教程中文版，讲 DataFrame 的创建方式和 loc 取行等常用操作，例子简单好上手。
- [How do I select a subset of a DataFrame?](https://pandas.pydata.org/docs/getting_started/intro_tutorials/03_subset_data.html)（英文）：官方图解教程，讲清取列、条件筛选以及 loc 和 iloc 的区别。
- [How do I read and write tabular data?](https://pandas.pydata.org/docs/getting_started/intro_tutorials/02_read_write.html)（英文）：官方读写数据教程，演示 read_csv、to_csv 以及读进来后怎么快速检查数据。
