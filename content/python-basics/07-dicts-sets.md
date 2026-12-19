---
title: 字典与集合
---
# 字典与集合

## 字典

字典（`dict`）存储“**键: 值**”对，可以通过键快速找到值，就像查字典时通过字查到解释。用花括号 `{}` 表示。

```python try
student = {"name": "张三", "age": 20, "major": "软件工程"}
print(student["name"])

student["age"] = 21             # 修改
student["city"] = "上海"         # 键不存在时就是新增
print(student)
print(len(student), "age" in student)
```

键必须是**不可变**类型（字符串、数字、元组），而且不能重复；值可以是任意类型。

## 安全地读取

用不存在的键直接读取会报 `KeyError`，用 `get()` 可以给出默认值：

```python try
student = {"name": "张三", "age": 20}
print(student.get("phone"))              # 不存在返回 None
print(student.get("phone", "未填写"))     # 指定默认值
# print(student["phone"])                # KeyError
```

## 删除

```python try
student = {"name": "张三", "age": 20, "city": "上海"}
del student["city"]
age = student.pop("age")      # 删除并返回值
print(student, age)
```

## 遍历字典

```python try
prices = {"苹果": 6.5, "香蕉": 3.0, "橙子": 4.8}

for name in prices:                  # 默认遍历键
    print(name)

for name, price in prices.items():   # 同时取键和值
    print(f"{name}: {price} 元/斤")

print(list(prices.keys()))
print(list(prices.values()))
print("最贵的是", max(prices, key=prices.get))
```

## 统计次数

字典非常适合做计数：键是要统计的东西，值是出现次数。

```python try
text = "the quick brown fox jumps over the lazy dog the end"
counts = {}
for word in text.split():
    counts[word] = counts.get(word, 0) + 1
print(counts)

# 按次数从多到少排序
for word, n in sorted(counts.items(), key=lambda item: item[1], reverse=True)[:3]:
    print(word, n)
```

`counts.get(word, 0) + 1` 是计数的惯用写法：第一次见到时取默认值 0。

排序时的 `key=lambda item: item[1]` 表示“按每一项的第 2 个元素（次数）排序”。`lambda` 是一种简短的匿名函数，第 2 关会详细学习。

## 字典推导式

```python try
names = ["apple", "banana", "kiwi"]
lengths = {name: len(name) for name in names}
print(lengths)

scores = {"张三": 88, "李四": 55, "王五": 72}
passed = {k: v for k, v in scores.items() if v >= 60}
print(passed)
```

## 嵌套：列表里放字典

真实数据经常是“一组记录”，每条记录是一个字典：

```python try
students = [
    {"name": "张三", "score": 88},
    {"name": "李四", "score": 95},
    {"name": "王五", "score": 72},
]
for s in students:
    print(s["name"], s["score"])

best = max(students, key=lambda s: s["score"])
print("最高分：", best["name"])
average = sum(s["score"] for s in students) / len(students)
print(f"平均分：{average:.1f}")
```

这种结构和后面要学的 JSON 数据、Pandas 表格几乎一一对应。

## 集合

集合（`set`）是**无序、不重复**的元素集合，常用于去重和判断成员：

```python try
nums = [1, 2, 2, 3, 3, 3]
unique = set(nums)
print(unique, len(unique))

tags = {"python", "ai"}
tags.add("data")
tags.add("python")       # 重复元素不会被加入
tags.discard("ai")
print(tags, "python" in tags)

empty = set()            # 注意：{} 是空字典，不是空集合
print(type(empty), type({}))
```

## 集合运算

```python try
a = {"张三", "李四", "王五"}       # 选了数学课的同学
b = {"李四", "赵六"}               # 选了英语课的同学
print(a & b)    # 交集：两门都选了
print(a | b)    # 并集：至少选了一门
print(a - b)    # 差集：只选了数学
print(a ^ b)    # 对称差：只选了其中一门
```

## 四种容器对比

| 类型 | 写法 | 有序 | 可修改 | 元素可重复 | 典型用途 |
| --- | --- | --- | --- | --- | --- |
| 列表 `list` | `[1, 2]` | ✅ | ✅ | ✅ | 一组有顺序的数据 |
| 元组 `tuple` | `(1, 2)` | ✅ | ❌ | ✅ | 不变的数据、多个返回值 |
| 字典 `dict` | `{"a": 1}` | ✅（按插入顺序） | ✅ | 键不可重复 | 按名字查找、计数 |
| 集合 `set` | `{1, 2}` | ❌ | ✅ | ❌ | 去重、成员判断、集合运算 |

## 小结

- 字典按键存取，`get()` 安全读取，`items()` 同时遍历键和值；
- `counts[k] = counts.get(k, 0) + 1` 是计数的惯用写法；
- 集合自动去重，支持交、并、差运算；
- 空字典是 `{}`，空集合是 `set()`。

## 扩展阅读

- [数据结构：字典](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#dictionaries)：官方教程讲字典的创建、按键取值、删除和 in 判断，例子简短清楚。
- [数据结构：集合](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#sets)：介绍集合去重和交并差运算，还演示了集合推导式。
- [内置类型：映射类型 dict](https://docs.python.org/zh-cn/3/builtins/stdtypes.html#typesmapping)：dict 全部方法的官方参考，get、setdefault、items 等用法都能在这里查到。
- [廖雪峰 Python 教程：使用dict和set](https://liaoxuefeng.com/books/python/basic/dict-set/index.html)：解释字典为什么查找快、为什么键必须是不可变对象，帮你理解原理而不只是会用。
