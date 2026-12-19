---
title: 推导式与生成器
---
# 推导式与生成器

## 列表推导式

**推导式**用一行代码从一个序列生成新的列表，比 `for` 循环 + `append` 更简洁：

```python try
squares = []
for x in range(1, 6):
    squares.append(x * x)
print(squares)

squares = [x * x for x in range(1, 6)]       # 等价的推导式
print(squares)

evens = [x for x in range(20) if x % 2 == 0]  # 带过滤条件
print(evens)

labels = ["及格" if s >= 60 else "不及格" for s in [55, 78, 92]]
print(labels)
```

格式：`[表达式 for 变量 in 序列 if 条件]`。注意区分两种 `if`：写在**末尾**的 `if` 是过滤；写在**前面**的 `A if 条件 else B` 是对每个元素取不同的值。

## 嵌套推导式

```python try
matrix = [[1, 2, 3], [4, 5, 6]]

flat = [x for row in matrix for x in row]          # 展平
print(flat)

transposed = [[row[i] for row in matrix] for i in range(3)]   # 转置
print(transposed)
```

嵌套推导式的 `for` 顺序和普通嵌套循环的顺序相同。超过两层时，写成普通循环往往更好读。

## 字典和集合推导式

```python try
names = ["apple", "banana", "cherry"]
lengths = {name: len(name) for name in names}
print(lengths)

scores = {"张三": 88, "李四": 55, "王五": 92}
passed = {k: v for k, v in scores.items() if v >= 60}
print(passed)

first_letters = {name[0] for name in names}
print(first_letters)
```

## zip 和 enumerate

这两个函数在推导式和循环里非常常用：

```python try
names = ["张三", "李四", "王五"]
scores = [88, 95, 79]

print(list(zip(names, scores)))
print(dict(zip(names, scores)))

for i, name in enumerate(names, start=1):
    print(i, name)
```

## 生成器

列表推导式会一次性把所有元素放进内存。把方括号换成圆括号，就得到**生成器表达式**：它不会立刻计算，而是“要一个算一个”。

```python try
import sys

big_list = [x * x for x in range(100000)]
big_gen = (x * x for x in range(100000))
print(sys.getsizeof(big_list), "字节")
print(sys.getsizeof(big_gen), "字节")

print(sum(x * x for x in range(100000)))   # 作为参数时可省略一层括号
```

处理大文件、海量数据时，生成器可以显著节省内存。

## yield 生成器函数

函数里使用 `yield`，它就变成了生成器函数。每次取值时运行到 `yield` 暂停，下次从暂停处继续：

```python try
def countdown(n):
    while n > 0:
        yield n
        n -= 1

for x in countdown(3):
    print(x)

gen = countdown(2)
print(next(gen))
print(next(gen))
```

一个实用的例子：把数据按固定大小分批——训练模型时的“mini-batch”就是这样取数据的。

```python try
def batches(data, size):
    for start in range(0, len(data), size):
        yield data[start:start + size]

for batch in batches(list(range(10)), 4):
    print(batch)
```

## 小结

- 列表推导式：`[表达式 for x in 序列 if 条件]`；还有字典推导式和集合推导式。
- `zip` 并行遍历多个序列，`enumerate` 同时拿到下标和元素。
- 生成器按需计算、节省内存；`yield` 可以写出生成器函数。

## 扩展阅读

- [数据结构：列表推导式](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#list-comprehensions)：官方教程对比 for 循环和推导式写法，下一节还讲了嵌套推导式实现矩阵转置。
- [类：生成器](https://docs.python.org/zh-cn/3/tutorial/classes.html#generators)：讲 yield 生成器函数怎样自动保存状态，下一节还介绍了生成器表达式。
- [函数式编程指引：生成器](https://docs.python.org/zh-cn/3/howto/functional.html#generators)：官方指南深入讲迭代器、生成器以及 send 方法，适合想进一步弄懂原理的读者。
- [廖雪峰 Python 教程：生成器](https://liaoxuefeng.com/books/python/advanced/generator/index.html)：从列表推导式讲到生成器，用斐波那契和杨辉三角练习 yield，容易上手。
