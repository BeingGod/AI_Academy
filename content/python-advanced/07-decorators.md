---
title: 装饰器与类型提示
---
# 装饰器与类型提示

## 函数可以返回函数

在函数内部再定义一个函数并返回它，内部函数可以记住外部函数的变量，这叫**闭包**：

```python try
def make_multiplier(n):
    def multiply(x):
        return x * n
    return multiply

double = make_multiplier(2)
triple = make_multiplier(3)
print(double(5), triple(5))
```

## 装饰器

**装饰器**是一个“接收函数、返回新函数”的函数，用来在不修改原函数代码的前提下，给它添加额外功能，比如计时、打日志、检查权限。

```python try
import time

def timer(func):
    def wrapper(*args, **kwargs):
        start = time.perf_counter()
        result = func(*args, **kwargs)
        cost = (time.perf_counter() - start) * 1000
        print(f"{func.__name__} 耗时 {cost:.2f} 毫秒")
        return result
    return wrapper

@timer
def slow_sum(n):
    return sum(range(n))

print(slow_sum(1_000_000))
```

`@timer` 写在函数定义上方，等价于 `slow_sum = timer(slow_sum)`。`wrapper` 用 `*args, **kwargs` 接收任意参数，所以这个装饰器可以套在任何函数上。

## functools.wraps

被装饰后，函数的名字和文档字符串会变成 `wrapper` 的。用 `functools.wraps` 可以保留原来的信息：

```python try
from functools import wraps

def log(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        print(f"调用 {func.__name__}，参数 {args}")
        return func(*args, **kwargs)
    return wrapper

@log
def add(a, b):
    """两数相加"""
    return a + b

print(add(2, 3))
print(add.__name__, add.__doc__)
```

## 常用的内置装饰器

`functools.lru_cache` 会缓存函数的结果，相同参数第二次调用时直接返回。递归计算斐波那契数时效果惊人：

```python try
from functools import lru_cache

@lru_cache(maxsize=None)
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)

print(fib(80))
```

类里常用的还有 `@property`（把方法当属性用）、`@staticmethod` 和 `@classmethod`：

```python try
class Circle:
    def __init__(self, r):
        self.r = r

    @property
    def area(self):
        return round(3.14159 * self.r ** 2, 2)

c = Circle(2)
print(c.area)        # 不需要写括号
```

在 Agent 框架里，你会经常见到 `@tool` 这样的装饰器：它把一个普通 Python 函数“注册”成大模型可以调用的工具。

## 类型提示

Python 是动态类型语言，但可以给参数和返回值加上**类型提示**，让代码更易读、编辑器提示更准确。类型提示不会在运行时强制检查。

```python try
def mean(values: list[float]) -> float:
    return sum(values) / len(values)

def find(names: list[str], target: str) -> int | None:
    return names.index(target) if target in names else None

print(mean([1.0, 2.0, 4.0]))
print(find(["a", "b"], "b"), find(["a"], "z"))
print(mean.__annotations__)
```

现代 Python 库（以及大模型的工具调用框架）大量使用类型提示，甚至根据它自动生成参数说明。

## 小结

- 闭包：内部函数记住外部函数的变量。
- 装饰器：`@装饰器` 等价于 `函数 = 装饰器(函数)`，配合 `functools.wraps` 保留函数信息。
- 常用装饰器：`lru_cache`、`property`、`dataclass`。
- 类型提示让代码更清晰，但不影响运行。

## 扩展阅读

- [廖雪峰 Python 教程：装饰器](https://liaoxuefeng.com/books/python/functional/decorator/index.html)：从函数对象、闭包一步步讲到带参数的装饰器和 functools.wraps，思路清楚。
- [functools.wraps](https://docs.python.org/zh-cn/3/library/functools.html#functools.wraps)：官方文档说明 wraps 怎样把原函数的名字和文档字符串复制到包装函数上。
- [内置函数：property](https://docs.python.org/zh-cn/3/builtins/functions.html#property)：讲 @property 以及 setter、deleter 的写法，把方法变成可读写的属性。
- [typing --- 对类型提示的支持](https://docs.python.org/zh-cn/3/library/typing.html)：类型提示的官方参考，涵盖 list[int]、Optional、Callable 等常见写法。
- [Type hints cheat sheet](https://mypy.readthedocs.io/en/stable/cheat_sheet_py3.html)（英文）：mypy 出的类型提示速查表，变量、函数、类的标注写法一页看全，适合随手查。
