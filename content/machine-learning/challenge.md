---
title: 客户流失预测
timeout: 120
---
一家电信公司想提前找出**可能流失的客户**，好及时挽留。给你一份客户表 `df`，每行一位客户：

| 列 | 含义 | 说明 |
| --- | --- | --- |
| `age` | 年龄 | 数值，**有缺失** |
| `tenure` | 在网月数 | 数值 |
| `monthly_fee` | 月费 | 数值，**有缺失** |
| `contract` | 合约类型 | 文字：`monthly` / `yearly` / `two_year` |
| `support` | 是否开通技术支持 | 文字：`yes` / `no` |
| `churn` | 是否流失（标签） | 1 = 流失，0 = 留存 |

请完成一个端到端的分类项目，实现两个函数：

1. **`build_model()`**：返回一个**未训练**的 sklearn 模型（通常是 `Pipeline`），它要能直接接收原始的特征表（含缺失值和文字列）进行 `fit` 和 `predict`。
2. **`evaluate(model, df)`**：
   - 特征 `X` 是除 `churn` 以外的所有列，标签 `y` 是 `churn`；
   - 用 `train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)` 划分；
   - 在训练集上训练**传入的** `model`，在测试集上预测；
   - 返回字典 `{"accuracy": …, "precision": …, "recall": …}`，都是测试集上的指标（流失 = 1 为正类）。

**通过标准**：测试集准确率 ≥ 0.84。测试还会用另一批客户数据检验，所以不要写死答案。

提示：直接用 `LogisticRegression()` 会因为文字和缺失值报错。回顾“特征工程与流水线”一章：数值列用 `SimpleImputer` + `StandardScaler`，类别列用 `OneHotEncoder`，再用 `make_column_transformer` 和 `make_pipeline` 组合起来。

```python starter
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score
from sklearn.model_selection import train_test_split


def make_data(n, seed):
    """生成模拟的客户数据（不用修改）。"""
    rng = np.random.default_rng(seed)
    age = rng.integers(18, 70, n).astype(float)
    tenure = rng.integers(1, 72, n).astype(float)
    fee = rng.normal(80, 30, n).clip(20, 200).round(1)
    contract = rng.choice(["monthly", "yearly", "two_year"], n, p=[0.5, 0.3, 0.2])
    support = rng.choice(["yes", "no"], n)
    z = (-0.05 * tenure + 0.025 * (fee - 80) + 0.02 * (40 - age)
         + np.select([contract == "monthly", contract == "yearly"], [1.5, -0.3], -1.5)
         + np.where(support == "no", 0.8, -0.4))
    z = 2.2 * z + 0.6
    churn = (rng.random(n) < 1 / (1 + np.exp(-z))).astype(int)
    age[rng.random(n) < 0.08] = np.nan
    fee[rng.random(n) < 0.05] = np.nan
    return pd.DataFrame({"age": age, "tenure": tenure, "monthly_fee": fee,
                         "contract": contract, "support": support, "churn": churn})


df = make_data(800, seed=2024)
print(df.head())
print("流失比例：", round(df["churn"].mean(), 3))


def build_model():
    # 在这里搭建预处理 + 模型的流水线
    return LogisticRegression()


def evaluate(model, df):
    # 在这里划分数据、训练、评估
    return {}


print(evaluate(build_model(), df))
```

```python test
import numpy as _np
import pandas as _pd
from sklearn.metrics import accuracy_score as _acc, precision_score as _prec, recall_score as _rec
from sklearn.model_selection import train_test_split as _split


def _make_data(n, seed):
    rng = _np.random.default_rng(seed)
    age = rng.integers(18, 70, n).astype(float)
    tenure = rng.integers(1, 72, n).astype(float)
    fee = rng.normal(80, 30, n).clip(20, 200).round(1)
    contract = rng.choice(["monthly", "yearly", "two_year"], n, p=[0.5, 0.3, 0.2])
    support = rng.choice(["yes", "no"], n)
    z = (-0.05 * tenure + 0.025 * (fee - 80) + 0.02 * (40 - age)
         + _np.select([contract == "monthly", contract == "yearly"], [1.5, -0.3], -1.5)
         + _np.where(support == "no", 0.8, -0.4))
    z = 2.2 * z + 0.6
    churn = (rng.random(n) < 1 / (1 + _np.exp(-z))).astype(int)
    age[rng.random(n) < 0.08] = _np.nan
    fee[rng.random(n) < 0.05] = _np.nan
    return _pd.DataFrame({"age": age, "tenure": tenure, "monthly_fee": fee,
                          "contract": contract, "support": support, "churn": churn})


def _check(seed):
    _df = _make_data(800, seed)
    _model = build_model()
    assert hasattr(_model, "fit") and hasattr(_model, "predict"), "build_model() 应返回带 fit 和 predict 方法的 sklearn 模型"
    try:
        _r = evaluate(_model, _df.copy())
    except ValueError as _e:
        raise AssertionError(f"模型无法直接处理原始数据（文字列、缺失值），请用流水线做预处理。原始错误：{_e}") from None
    assert isinstance(_r, dict), "evaluate() 应返回字典"
    for _k in ("accuracy", "precision", "recall"):
        assert _k in _r, f"返回结果缺少键 {_k!r}"
    _X, _y = _df.drop(columns="churn"), _df["churn"]
    _, _Xte, _, _yte = _split(_X, _y, test_size=0.25, random_state=0, stratify=_y)
    try:
        _pred = _model.predict(_Xte)
    except Exception:
        raise AssertionError("evaluate() 应该训练传入的 model（调用 model.fit），而不是另建一个模型") from None
    for _k, _f in (("accuracy", _acc), ("precision", _prec), ("recall", _rec)):
        _want = _f(_yte, _pred)
        assert abs(float(_r[_k]) - _want) < 1e-9, \
            f"{_k} 应为 {_want:.4f}，实际是 {float(_r[_k]):.4f}。请检查数据划分参数，以及是否在测试集上计算"
    return _r


_r1 = _check(2024)
assert _r1["accuracy"] >= 0.84, f"测试集准确率为 {_r1['accuracy']:.3f}，需要达到 0.84。是否用上了 contract 和 support 两个类别特征？"
_r2 = _check(7)
assert _r2["accuracy"] >= 0.84, f"换一批客户数据后，准确率为 {_r2['accuracy']:.3f}，需要达到 0.84"
print(f"✓ 全部测试通过（准确率 {_r1['accuracy']:.3f} / {_r2['accuracy']:.3f}）")
```

```python solution
import numpy as np
import pandas as pd
from sklearn.compose import make_column_transformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler


def make_data(n, seed):
    """生成模拟的客户数据（不用修改）。"""
    rng = np.random.default_rng(seed)
    age = rng.integers(18, 70, n).astype(float)
    tenure = rng.integers(1, 72, n).astype(float)
    fee = rng.normal(80, 30, n).clip(20, 200).round(1)
    contract = rng.choice(["monthly", "yearly", "two_year"], n, p=[0.5, 0.3, 0.2])
    support = rng.choice(["yes", "no"], n)
    z = (-0.05 * tenure + 0.025 * (fee - 80) + 0.02 * (40 - age)
         + np.select([contract == "monthly", contract == "yearly"], [1.5, -0.3], -1.5)
         + np.where(support == "no", 0.8, -0.4))
    z = 2.2 * z + 0.6
    churn = (rng.random(n) < 1 / (1 + np.exp(-z))).astype(int)
    age[rng.random(n) < 0.08] = np.nan
    fee[rng.random(n) < 0.05] = np.nan
    return pd.DataFrame({"age": age, "tenure": tenure, "monthly_fee": fee,
                         "contract": contract, "support": support, "churn": churn})


df = make_data(800, seed=2024)
print(df.head())
print("流失比例：", round(df["churn"].mean(), 3))


def build_model():
    pre = make_column_transformer(
        (make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), ["age", "tenure", "monthly_fee"]),
        (OneHotEncoder(handle_unknown="ignore"), ["contract", "support"]),
    )
    return make_pipeline(pre, LogisticRegression())


def evaluate(model, df):
    X, y = df.drop(columns="churn"), df["churn"]
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)
    model.fit(X_train, y_train)
    pred = model.predict(X_test)
    return {
        "accuracy": accuracy_score(y_test, pred),
        "precision": precision_score(y_test, pred),
        "recall": recall_score(y_test, pred),
    }


print(evaluate(build_model(), df))
```
