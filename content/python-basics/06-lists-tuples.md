---
title: 列表与元组
---
# 列表与元组

## 列表

列表（`list`）是**有序、可修改**的一组元素，用方括号 `[]` 表示。元素可以是任意类型，也可以混合存放。

```python try
fruits = ["苹果", "香蕉", "橙子"]
nums = [3, 1, 4, 1, 5]
mixed = [1, "two", 3.0, True]
empty = []

print(fruits, len(fruits))
print(nums[0], nums[-1])     # 索引规则与字符串相同
print(nums[1:4])             # 切片
print("香蕉" in fruits)
```

## 增删改

```python try
fruits = ["苹果", "香蕉", "橙子"]
fruits[0] = "青苹果"          # 修改
fruits.append("葡萄")         # 末尾添加
fruits.insert(1, "梨")        # 在索引 1 处插入
print(fruits)

fruits.remove("香蕉")         # 按值删除第一个匹配项
last = fruits.pop()           # 删除并返回最后一个
first = fruits.pop(0)         # 删除并返回指定位置
del fruits[0]                 # 按索引删除
print(fruits, last, first)

more = ["芒果", "西瓜"]
fruits.extend(more)           # 把另一个列表的元素逐个加入
print(fruits)
```

| 方法 | 作用 |
| --- | --- |
| `append(x)` | 末尾添加一个元素 |
| `insert(i, x)` | 在位置 i 插入 |
| `extend(lst)` | 追加另一个列表的全部元素 |
| `remove(x)` | 删除第一个值为 x 的元素 |
| `pop(i)` | 删除并返回位置 i 的元素，默认最后一个 |
| `index(x)` / `count(x)` | 查找位置 / 统计次数 |
| `sort()` / `reverse()` | 原地排序 / 原地反转 |

## 排序

```python try
scores = [88, 95, 72, 60, 99]
print(sorted(scores))                  # 返回新列表，原列表不变
print(scores)
scores.sort(reverse=True)              # 原地从大到小排序，返回 None
print(scores)

words = ["banana", "Apple", "cherry"]
print(sorted(words, key=len))          # 按长度排序
print(sorted(words, key=str.lower))    # 忽略大小写排序
```

`sorted()` 返回新列表，`list.sort()` 直接修改原列表。注意 `scores = scores.sort()` 是常见错误，`sort()` 的返回值是 `None`。

## 常用内置函数

```python try
nums = [3, 1, 4, 1, 5, 9, 2, 6]
print(len(nums), sum(nums), max(nums), min(nums))
print(sum(nums) / len(nums))
print(list(range(5)))
print(list("abc"))
```

## 列表推导式

用一行代码根据已有序列生成新列表，格式是 `[表达式 for 变量 in 序列 if 条件]`：

```python try
squares = [x * x for x in range(1, 11)]
print(squares)

evens = [x for x in range(20) if x % 2 == 0]
print(evens)

names = [" alice ", "BOB", " Carol"]
clean = [n.strip().title() for n in names]
print(clean)
```

## 引用与复制

把一个列表赋值给另一个变量，**不会复制**，两个名字指向同一个列表：

```python try
a = [1, 2, 3]
b = a
b.append(4)
print(a)          # a 也变了：[1, 2, 3, 4]

c = a.copy()      # 或 a[:]、list(a)，得到独立的副本
c.append(5)
print(a, c)
```

## 二维列表

列表里放列表，可以表示表格、矩阵：

```python try
matrix = [
    [1, 2, 3],
    [4, 5, 6],
]
print(matrix[1][2])             # 第 2 行第 3 列：6
for row in matrix:
    print(row, "行和 =", sum(row))
```

## 元组

元组（`tuple`）和列表类似，但创建后**不能修改**，用圆括号表示。适合存放不该被改动的数据，如坐标、日期。

```python try
point = (3, 4)
print(point[0], point[1])
# point[0] = 5   # 会报 TypeError，元组不可修改

x, y = point             # 解包：把元组的元素分别赋给变量
print(f"x={x}, y={y}")

single = (5,)            # 只有一个元素的元组要加逗号
print(type(single), type((5)))

def min_max(nums):                 # def 用来定义函数，第 2 关会详细学习
    return min(nums), max(nums)    # 函数返回多个值，其实返回的是元组

low, high = min_max([3, 8, 1])
print(low, high)
```

## 小结

- 列表 `[]` 有序可变，元组 `()` 有序不可变；
- `append`、`insert`、`pop`、`remove` 增删元素，`sorted()` 返回新列表，`sort()` 原地排序；
- 列表推导式 `[x for x in seq if cond]` 简洁地生成列表；
- `b = a` 不是复制，要复制用 `a.copy()`。

## 扩展阅读

- [数据结构：列表详解](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#more-on-lists)：官方教程列出 append、insert、pop、sort 等列表方法，还讲了用列表实现栈和队列。
- [数据结构：元组和序列](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#tuples-and-sequences)：讲元组的打包与解包、只有一个元素时的写法，以及元组与列表的区别。
- [排序的技术](https://docs.python.org/zh-cn/3/howto/sorting.html)：官方排序指南，从 sort 和 sorted 讲到 key 参数和多级排序，排序问题基本都能找到答案。
- [copy --- 浅层及深层拷贝操作](https://docs.python.org/zh-cn/3/library/copy.html)：说明浅拷贝和深拷贝的区别，二维列表复制出问题时一看就明白原因。
- [廖雪峰 Python 教程：使用list和tuple](https://liaoxuefeng.com/books/python/basic/list-tuple/index.html)：通俗讲解列表和元组的增删改查，以及“可变元组”的陷阱。
