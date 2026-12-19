---
title: 面向对象与类
---
# 面向对象与类

**类**（class）是创建对象的模板，把“数据”（属性）和“操作数据的函数”（方法）放在一起。机器学习库里的模型几乎都是类：scikit-learn 的 `LinearRegression()`、PyTorch 的 `nn.Module`，用法都是“创建对象 → 调用方法”。

## 定义类和创建对象

```python try
class Dog:
    def __init__(self, name, age):
        self.name = name          # 属性
        self.age = age

    def bark(self):               # 方法
        return f"{self.name}：汪汪！"

d1 = Dog("旺财", 3)
d2 = Dog("小白", 1)
print(d1.bark())
print(d2.name, d2.age)
d2.age += 1
print(d2.age)
```

- `__init__` 是**构造方法**，创建对象时自动调用，用来设置初始属性。
- `self` 指向当前对象本身，每个方法的第一个参数都是它，调用时不需要传。

## 类属性和实例属性

```python try
class Student:
    school = "智学 AI 学院"        # 类属性：所有对象共享
    count = 0

    def __init__(self, name):
        self.name = name           # 实例属性：每个对象各自一份
        Student.count += 1

a = Student("张三")
b = Student("李四")
print(a.school, b.school)
print("学生人数：", Student.count)
```

## 特殊方法

以双下划线开头和结尾的方法叫**特殊方法**，让对象能配合 Python 的内置语法：

```python try
class Vector:
    def __init__(self, x, y):
        self.x, self.y = x, y

    def __repr__(self):                 # print 时显示的样子
        return f"Vector({self.x}, {self.y})"

    def __add__(self, other):           # 支持 +
        return Vector(self.x + other.x, self.y + other.y)

    def __len__(self):                  # 支持 len()
        return 2

v = Vector(1, 2) + Vector(3, 4)
print(v, len(v))
```

## 继承

子类可以继承父类的属性和方法，并添加或**重写**（override）其中的一部分：

```python try
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "……"

    def intro(self):
        return f"我是{self.name}，{self.speak()}"

class Cat(Animal):
    def speak(self):                    # 重写父类方法
        return "喵～"

class Bird(Animal):
    def __init__(self, name, can_fly=True):
        super().__init__(name)          # 调用父类的构造方法
        self.can_fly = can_fly

    def speak(self):
        return "叽叽" if self.can_fly else "（不会飞的鸟）"

for animal in [Animal("某动物"), Cat("咪咪"), Bird("企鹅", can_fly=False)]:
    print(animal.intro())

print(isinstance(Cat("a"), Animal))
```

同样调用 `intro()`，不同子类表现不同，这叫**多态**。

## 一个“模型”风格的类

下面模仿 scikit-learn 的接口写一个最简单的“模型”：`fit` 学习数据，`predict` 给出预测。

```python try
class MeanPredictor:
    """永远预测训练数据平均值的模型"""

    def __init__(self):
        self.mean_ = None

    def fit(self, y):
        self.mean_ = sum(y) / len(y)
        return self                      # 返回自身，可以链式调用

    def predict(self, n):
        if self.mean_ is None:
            raise RuntimeError("请先调用 fit()")
        return [self.mean_] * n

model = MeanPredictor().fit([3, 5, 7])
print(model.mean_)
print(model.predict(2))
```

## dataclass

只用来存数据的类，可以用 `@dataclass` 自动生成 `__init__` 和 `__repr__`：

```python try
from dataclasses import dataclass

@dataclass
class Point:
    x: float
    y: float = 0.0

p = Point(3, 4)
print(p, p.x)
print(p == Point(3, 4))
```

## 小结

- `class` 定义类，`__init__` 初始化属性，方法的第一个参数是 `self`。
- 特殊方法（`__repr__`、`__add__`、`__len__` 等）让对象支持内置语法。
- 继承可以复用代码，子类可以重写父类的方法，用 `super()` 调用父类。

## 扩展阅读

- [类：初探类](https://docs.python.org/zh-cn/3/tutorial/classes.html#a-first-look-at-classes)：官方教程讲类定义、__init__、实例对象和方法，以及类变量与实例变量的区别。
- [数据模型：特殊方法名称](https://docs.python.org/zh-cn/3/reference/datamodel.html#special-method-names)：__repr__、__add__、__len__ 等所有魔术方法的官方说明，想让对象支持更多运算时查这里。
- [dataclasses --- 数据类](https://docs.python.org/zh-cn/3/library/dataclasses.html)：@dataclass 的完整文档，包括默认值、field 和 frozen 等常用选项。
- [廖雪峰 Python 教程：类和实例](https://liaoxuefeng.com/books/python/oop/class/index.html)：用 Student 类的例子讲类、实例、__init__ 和数据封装，讲法通俗易懂。
- [廖雪峰 Python 教程：继承和多态](https://liaoxuefeng.com/books/python/oop/extend/index.html)：讲子类继承、方法重写和多态，以及 Python 的“鸭子类型”是怎么回事。
