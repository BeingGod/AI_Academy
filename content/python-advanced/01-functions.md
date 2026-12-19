---
title: 函数
---
# 函数

函数把一段代码打包起来并起一个名字，需要时“调用”它即可。函数让程序更短、更好读，也更容易修改。

## 定义和调用

用 `def` 定义函数，`return` 返回结果。没有 `return` 的函数返回 `None`。

```python try
def area(width, height):
    """计算长方形面积"""
    return width * height

print(area(3, 4))
print(area(2.5, 2))

def greet(name):
    print(f"你好，{name}！")

result = greet("小明")
print(result)
```

紧跟在 `def` 下一行的三引号字符串叫**文档字符串**（docstring），用来说明函数的用途，`help(area)` 可以查看它。

## 参数的几种写法

### 默认参数

给参数一个默认值，调用时就可以省略它：

```python try
def power(base, exp=2):
    return base ** exp

print(power(5))       # 使用默认值 exp=2
print(power(2, 10))   # 覆盖默认值
```

> 注意：默认值不要用列表、字典这类**可变对象**，否则多次调用会共享同一个对象。需要时用 `None` 代替，再在函数里创建。

### 关键字参数

调用时写上参数名，就不用记参数顺序：

```python try
def describe(name, age, city="上海"):
    return f"{name}，{age} 岁，来自{city}"

print(describe("张三", 20))
print(describe(age=19, name="李四", city="北京"))
```

### 可变参数 `*args` 和 `**kwargs`

`*args` 把多余的位置参数收集成**元组**，`**kwargs` 把多余的关键字参数收集成**字典**：

```python try
def total(*numbers):
    print("收到：", numbers)
    return sum(numbers)

print(total(1, 2, 3))
print(total())

def profile(name, **info):
    print(name, info)

profile("王五", age=22, major="数据科学")

nums = [4, 5, 6]
print(total(*nums))   # 调用时用 * 把列表拆开传入
```

## 返回多个值

`return` 后面写多个值，实际返回的是一个元组，可以直接拆包：

```python try
def min_max(values):
    return min(values), max(values)

low, high = min_max([3, 9, 1, 7])
print(low, high)
```

## 作用域

函数内部创建的变量是**局部变量**，函数外看不到；函数外的变量是**全局变量**，函数内可以读取。

```python try
rate = 0.1              # 全局变量

def with_tax(price):
    tax = price * rate  # tax 是局部变量
    return price + tax

print(with_tax(100))
# print(tax)            # 会报 NameError：函数外没有 tax
```

如果确实要在函数里修改全局变量，需要先用 `global` 声明，但一般更推荐通过参数和返回值传递数据。

## lambda 匿名函数

`lambda 参数: 表达式` 定义一个只有一行的小函数，常用作 `sorted`、`max` 等函数的 `key`：

```python try
square = lambda x: x * x
print(square(6))

students = [("张三", 88), ("李四", 95), ("王五", 79)]
print(sorted(students, key=lambda s: s[1], reverse=True))
print(max(students, key=lambda s: s[1]))
```

## 函数也是对象

函数可以赋值给变量、放进列表、作为参数传给另一个函数：

```python try
def apply(func, values):
    return [func(v) for v in values]

print(apply(abs, [-1, 2, -3]))
print(apply(str.upper, ["a", "b"]))
```

## 小结

- `def` 定义函数，`return` 返回结果，没有 `return` 返回 `None`。
- 参数可以有默认值，可以用关键字传参；`*args` 收集位置参数，`**kwargs` 收集关键字参数。
- 函数内的变量是局部变量；`lambda` 适合写简短的一次性函数。

## 扩展阅读

- [更多控制流工具：定义函数](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#defining-functions)：官方教程以斐波那契数列为例讲 def、return 和文档字符串，入门函数的好材料。
- [更多控制流工具：函数定义详解](https://docs.python.org/zh-cn/3/tutorial/controlflow.html#more-on-defining-functions)：系统讲默认参数、关键字参数、*args、**kwargs 和 lambda，比本章更全面。
- [类：作用域和命名空间](https://docs.python.org/zh-cn/3/tutorial/classes.html#python-scopes-and-namespaces)：讲清局部、全局作用域以及 global、nonlocal，弄懂变量到底在哪里能用。
- [廖雪峰 Python 教程：函数的参数](https://liaoxuefeng.com/books/python/function/parameter/index.html)：逐一讲五种参数及其组合顺序，还提醒了默认参数用可变对象的大坑。
- [廖雪峰 Python 教程：匿名函数](https://liaoxuefeng.com/books/python/functional/lambda/index.html)：简短介绍 lambda 的写法和限制，以及它和 map、sorted 搭配的常见用法。
