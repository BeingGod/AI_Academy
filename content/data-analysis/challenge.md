---
title: 销售数据分析
timeout: 60
---
你拿到了一家小店的两张表：订单表 `orders` 和商品表 `products`。订单表里有重复记录和缺失值。请实现函数 `analyze(orders, products)`，完成清洗、合并和统计，返回一个字典：

| 键 | 含义 |
| --- | --- |
| `"orders"` | 清洗后的有效订单数 |
| `"revenue"` | 总销售额，保留 2 位小数 |
| `"by_category"` | 各品类销售额的字典 `{品类: 销售额}`，销售额保留 2 位小数 |
| `"top_category"` | 销售额最高的品类 |
| `"best_month"` | 销售额最高的月份（整数 1~12） |

清洗规则：

1. 完全相同的重复行只保留一行；
2. `quantity` 缺失的订单丢弃；
3. 在 `products` 中找不到对应 `product_id` 的订单丢弃。

每笔订单的销售额 = `quantity × price`。月份取自 `date` 列（格式如 `"2024-03-15"`）。

提示：`drop_duplicates`、`dropna(subset=...)`、`merge`（默认内连接正好会丢弃找不到的商品）、`pd.to_datetime(...).dt.month`、`groupby(...).sum()`、`idxmax()`。测试还会用另一份数据检验你的函数，所以不要写死答案。

```python starter
import numpy as np
import pandas as pd

orders = pd.DataFrame({
    "order_id": [1, 2, 2, 3, 4, 5, 6],
    "product_id": ["P1", "P2", "P2", "P1", "P3", "P9", "P2"],
    "quantity": [2, 1, 1, np.nan, 5, 1, 3],
    "date": ["2024-01-05", "2024-01-20", "2024-01-20", "2024-02-02",
             "2024-02-14", "2024-03-01", "2024-03-09"],
})
products = pd.DataFrame({
    "product_id": ["P1", "P2", "P3"],
    "category": ["Book", "Food", "Book"],
    "price": [39.9, 12.5, 20.0],
})


def analyze(orders, products):
    # 在这里写代码
    return {}


print(analyze(orders, products))
```

```python test
import numpy as _np
import pandas as _pd

_r = analyze(orders, products)
assert isinstance(_r, dict), "analyze() 应该返回字典"
for _k in ("orders", "revenue", "by_category", "top_category", "best_month"):
    assert _k in _r, f"返回结果缺少键 {_k!r}"
assert _r["orders"] == 4, f"有效订单应为 4 笔，实际是 {_r['orders']}"
assert abs(_r["revenue"] - 229.8) < 1e-6, f"总销售额应为 229.8，实际是 {_r['revenue']}"
assert {k: round(float(v), 2) for k, v in _r["by_category"].items()} == {"Book": 179.8, "Food": 50.0}, \
    f"各品类销售额不正确：{_r['by_category']}"
assert _r["top_category"] == "Book", f"销售额最高的品类应为 Book，实际是 {_r['top_category']}"
assert int(_r["best_month"]) == 2, f"销售额最高的月份应为 2，实际是 {_r['best_month']}"

_orders2 = _pd.DataFrame({
    "order_id": [10, 11, 12, 12, 13, 14],
    "product_id": ["A", "B", "B", "B", "C", "A"],
    "quantity": [1, 4, 2, 2, _np.nan, 10],
    "date": ["2024-07-01", "2024-07-15", "2024-11-11", "2024-11-11", "2024-11-12", "2024-12-01"],
})
_products2 = _pd.DataFrame({"product_id": ["A", "B", "C"], "category": ["Toy", "Pen", "Pen"],
                            "price": [9.99, 3.0, 100.0]})
_r2 = analyze(_orders2.copy(), _products2.copy())
assert _r2["orders"] == 4, f"换一份数据后，有效订单应为 4 笔，实际是 {_r2['orders']}"
assert abs(_r2["revenue"] - 127.89) < 1e-6, f"换一份数据后，总销售额应为 127.89，实际是 {_r2['revenue']}"
assert _r2["top_category"] == "Toy", "换一份数据后，最高品类应为 Toy，请不要写死答案"
assert int(_r2["best_month"]) == 12, "换一份数据后，最佳月份应为 12，请不要写死答案"
print("✓ 全部测试通过")
```

```python solution
import numpy as np
import pandas as pd

orders = pd.DataFrame({
    "order_id": [1, 2, 2, 3, 4, 5, 6],
    "product_id": ["P1", "P2", "P2", "P1", "P3", "P9", "P2"],
    "quantity": [2, 1, 1, np.nan, 5, 1, 3],
    "date": ["2024-01-05", "2024-01-20", "2024-01-20", "2024-02-02",
             "2024-02-14", "2024-03-01", "2024-03-09"],
})
products = pd.DataFrame({
    "product_id": ["P1", "P2", "P3"],
    "category": ["Book", "Food", "Book"],
    "price": [39.9, 12.5, 20.0],
})


def analyze(orders, products):
    df = orders.drop_duplicates().dropna(subset=["quantity"])
    df = df.merge(products, on="product_id")
    df["amount"] = df["quantity"] * df["price"]
    df["month"] = pd.to_datetime(df["date"]).dt.month

    by_category = df.groupby("category")["amount"].sum().round(2)
    by_month = df.groupby("month")["amount"].sum()
    return {
        "orders": len(df),
        "revenue": round(float(df["amount"].sum()), 2),
        "by_category": by_category.to_dict(),
        "top_category": by_category.idxmax(),
        "best_month": int(by_month.idxmax()),
    }


print(analyze(orders, products))
```
