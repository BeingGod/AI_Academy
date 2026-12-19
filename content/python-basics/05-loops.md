---
title: 循环
---
# 循环

需要重复做同一件事时，用循环。Python 有两种循环：`for` 循环用于“遍历一组数据”，`while` 循环用于“条件满足就一直做”。

## for 循环

`for` 依次取出序列中的每个元素：

```python try
for ch in "Python":
    print(ch)

for fruit in ["苹果", "香蕉", "橙子"]:
    print("我喜欢", fruit)
```

## range 函数

`range()` 生成一串整数，常和 `for` 搭配，表示“重复 n 次”：

| 写法 | 生成的数 |
| --- | --- |
| `range(5)` | 0, 1, 2, 3, 4 |
| `range(2, 6)` | 2, 3, 4, 5 |
| `range(0, 10, 3)` | 0, 3, 6, 9 |
| `range(5, 0, -1)` | 5, 4, 3, 2, 1 |

和切片一样，`range(a, b)` 包含 a、不包含 b。

```python try
total = 0
for i in range(1, 101):
    total += i
print("1 到 100 的和：", total)

for i in range(3):
    print(f"第 {i + 1} 次")
```

## 累加与计数

循环最常见的用法是“边走边记”：

```python try
scores = [88, 95, 72, 60, 99, 45]
total = 0
passed = 0
highest = scores[0]
for s in scores:
    total += s
    if s >= 60:
        passed += 1
    if s > highest:
        highest = s
print("平均分", total / len(scores))
print("及格人数", passed)
print("最高分", highest)
```

## enumerate 与 zip

需要同时拿到**序号**和元素时用 `enumerate()`；需要同时遍历**两个列表**时用 `zip()`：

```python try
names = ["张三", "李四", "王五"]
scores = [88, 95, 72]

for i, name in enumerate(names, start=1):
    print(i, name)

for name, score in zip(names, scores):
    print(f"{name}: {score}")
```

## while 循环

条件为真就一直执行，适合事先不知道要循环多少次的情况：

```python try
money = 100
days = 0
while money > 0:
    money -= 15
    days += 1
print(f"{days} 天后钱花完了，余额 {money}")
```

> 如果条件永远为真，就会形成**死循环**。本站运行超过 10 秒的程序会被自动停止；在自己电脑上可以按 Ctrl+C 中断。

## break 与 continue

- `break`：立刻结束整个循环；
- `continue`：跳过本次剩下的语句，直接进入下一次。

```python try
for i in range(1, 11):
    if i % 2 == 0:
        continue      # 跳过偶数
    if i > 7:
        break         # 超过 7 就停止
    print(i)
```

## 循环的 else

循环正常结束（没有被 `break` 打断）时执行 `else` 块，常用于“查找失败”的处理：

```python try
n = 29
for i in range(2, n):
    if n % i == 0:
        print(n, "不是质数，能被", i, "整除")
        break
else:
    print(n, "是质数")
```

## 嵌套循环

循环里还可以有循环。外层每走一步，内层完整走一遍：

```python try
for i in range(1, 10):
    for j in range(1, i + 1):
        print(f"{j}×{i}={i * j}", end="\t")
    print()
```

## 小结

- `for x in 序列` 遍历每个元素，`range()` 生成整数序列；
- `enumerate()` 同时得到序号，`zip()` 并行遍历多个序列；
- `while` 在条件为真时重复，注意避免死循环；
- `break` 跳出循环，`continue` 跳过本次。

## 扩展阅读

- [更多控制流工具：for 语句](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#for-statements)：官方教程讲 for 怎样遍历序列，以及遍历时修改集合的正确做法。
- [更多控制流工具：range() 函数](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#the-range-function)：讲 range 的起点、终点、步长三个参数，弄清它为什么不包含终点。
- [更多控制流工具：循环中的 else 子句](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#else-clauses-on-loops)：用找质数的例子讲 break 与循环 else 的配合，读懂这个容易让人困惑的语法。
- [数据结构：循环的技巧](https://docs.python.org/zh-cn/3/tutorial/datastructures.html#looping-techniques)：汇总 enumerate、zip、reversed、sorted 等循环小技巧，让循环写得更地道。
- [廖雪峰 Python 教程：循环](https://liaoxuefeng.com/books/python/basic/loop/index.html)：用累加求和等例子讲 for 和 while，并配有练习题，适合新手巩固。
