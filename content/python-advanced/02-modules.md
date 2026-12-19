---
title: 模块与标准库
---
# 模块与标准库

一个 `.py` 文件就是一个**模块**。Python 自带了大量现成的模块，统称**标准库**，号称“自带电池”。用 `import` 就能使用它们。

## import 的几种写法

```python try
import math
print(math.sqrt(16), math.pi)

from math import floor, ceil
print(floor(3.7), ceil(3.2))

import datetime as dt     # 起一个短别名
print(dt.date(2024, 9, 1))
```

- `import 模块`：使用时写 `模块.名字`，来源清楚，推荐。
- `from 模块 import 名字`：可以直接用名字。
- `import 模块 as 别名`：模块名太长时使用，比如数据分析中常见的 `import numpy as np`。

> 不推荐 `from 模块 import *`，它会把一堆名字导入进来，容易和你自己的变量重名。

## math：数学函数

```python try
import math

print(math.sqrt(2))          # 平方根
print(math.pow(2, 10))       # 幂，结果是浮点数
print(math.log(math.e))      # 自然对数
print(math.log10(1000))
print(math.sin(math.pi / 2))
print(math.isclose(0.1 + 0.2, 0.3))   # 浮点数比较请用 isclose
```

## random：随机数

```python try
import random

random.seed(42)                     # 固定种子，结果可复现
print(random.random())              # [0, 1) 之间的小数
print(random.randint(1, 6))         # 1~6 的整数，模拟掷骰子
print(random.choice(["石头", "剪刀", "布"]))

cards = list(range(1, 11))
random.shuffle(cards)               # 原地打乱
print(cards)
print(random.sample(cards, 3))      # 不重复地抽 3 个
```

机器学习里划分训练集、初始化参数都会用到随机数，固定 `seed` 能让实验结果可以复现。

## datetime：日期和时间

```python try
from datetime import date, datetime, timedelta

d = date(2024, 9, 1)
print(d.year, d.month, d.weekday())       # weekday：周一是 0

later = d + timedelta(days=100)
print("100 天后：", later)
print("相差天数：", (date(2025, 1, 1) - d).days)

t = datetime(2024, 9, 1, 8, 30)
print(t.strftime("%Y年%m月%d日 %H:%M"))
print(datetime.strptime("2024-12-31", "%Y-%m-%d").date())
```

## collections：更好用的容器

```python try
from collections import Counter, defaultdict

words = "the cat and the dog and the bird".split()
counter = Counter(words)
print(counter)
print(counter.most_common(2))

groups = defaultdict(list)       # 访问不存在的键时自动创建空列表
for name, cls in [("张三", "1班"), ("李四", "2班"), ("王五", "1班")]:
    groups[cls].append(name)
print(dict(groups))
```

`Counter` 用来计数，`defaultdict` 省去了“键不存在先初始化”的麻烦。

## 自己的模块和第三方包

- 把函数写在 `tools.py` 里，同目录的其他文件就能 `import tools` 使用。
- 多个模块放进一个文件夹就组成**包**（package）。
- 标准库之外的包（如 NumPy、Pandas）需要用 `pip install 包名` 安装。本站的在线运行环境已经内置了 NumPy、Pandas、Matplotlib 和 scikit-learn。

模块里常见这样一段代码：

```python
if __name__ == "__main__":
    main()
```

直接运行这个文件时 `__name__` 是 `"__main__"`，会执行 `main()`；被别的文件 `import` 时则不会执行。

## 小结

- `import` 导入模块，推荐 `import 模块` 或 `import 模块 as 别名`。
- 常用标准库：`math` 数学、`random` 随机数、`datetime` 日期时间、`collections` 容器。
- 第三方包用 `pip` 安装。

## 扩展阅读

- [模块](https://docs.python.org/zh-cn/3/tutorial/modules.html)：官方教程讲 import 的各种写法、模块搜索路径、包，以及 __name__ == "__main__" 的作用。
- [标准库概览](https://docs.python.org/zh-cn/3/tutorial/stdlib.html)：带你快速浏览 os、math、random、datetime 等常用标准库，知道遇到需求时去哪找。
- [datetime --- 基本日期和时间类型](https://docs.python.org/zh-cn/3/library/datetime.html)：date、datetime、timedelta 的完整参考，strftime 格式代码表尤其常用。
- [collections --- 容器数据类型](https://docs.python.org/zh-cn/3/library/collections.html)：Counter、defaultdict、deque 等容器的官方文档，每个都配有实用示例。
- [虚拟环境和包](https://docs.python.org/zh-cn/3/tutorial/venv.html)：讲怎么用 venv 建隔离环境、用 pip 安装第三方包，以后装 NumPy、Pandas 都用得上。
