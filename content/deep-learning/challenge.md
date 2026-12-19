---
title: 手写两层神经网络识别数字
timeout: 90
---
不使用任何深度学习框架，用 NumPy 实现一个两层神经网络，识别 8×8 的手写数字（0~9）。

网络结构：`输入 64 → 隐藏层 32（ReLU）→ 输出层 10（Softmax）`。参数存放在字典 `params` 里：`W1 (64, 32)`、`b1 (32,)`、`W2 (32, 10)`、`b2 (10,)`。初始化、训练循环和预测的代码已经写好，你需要实现其中最核心的两个函数：

**1. `forward(params, X)`**：前向传播。`X` 的形状是 `(n, 64)`，返回 `(H, P)`：

- `H = relu(X @ W1 + b1)`，形状 `(n, 32)`；
- `P = softmax(H @ W2 + b2)`，形状 `(n, 10)`，每行是 10 个数字的概率，和为 1。计算 Softmax 前先减去每行的最大值，防止溢出。

**2. `backward(params, X, y, H, P)`**：反向传播。`y` 是长度为 `n` 的整数标签数组，`H`、`P` 是前向传播的结果。返回字典 `{"W1": …, "b1": …, "W2": …, "b2": …}`，分别是**平均交叉熵损失**对各参数的梯度，形状与参数相同：

- 输出层：`dZ2 = (P - Y) / n`，其中 `Y` 是 `y` 的独热编码（可以用 `np.eye(10)[y]`）；
- `dW2 = H.T @ dZ2`，`db2 = dZ2.sum(axis=0)`；
- 传回隐藏层：`dH = dZ2 @ W2.T`，再经过 ReLU：在 `H` 为 0 的位置把梯度清零，得到 `dZ1`；
- `dW1 = X.T @ dZ1`，`db1 = dZ1.sum(axis=0)`。

测试会检查：前向传播的结果是否正确；用数值梯度检验你的反向传播；用你的两个函数完整训练一遍后，**测试集准确率是否达到 0.93**。

提示：先点「运行」，起始代码能跑通，但准确率只有 10% 左右（瞎猜）。实现 `forward` 后，损失应从约 2.3 开始；再实现 `backward`，损失会迅速下降。

```python starter
import numpy as np
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split

X, y = load_digits(return_X_y=True)
X = X / 16.0
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)


def init_params(n_in=64, n_hidden=32, n_out=10, seed=0):
    rng = np.random.default_rng(seed)
    return {
        "W1": rng.normal(0, np.sqrt(2 / n_in), (n_in, n_hidden)),
        "b1": np.zeros(n_hidden),
        "W2": rng.normal(0, np.sqrt(1 / n_hidden), (n_hidden, n_out)),
        "b2": np.zeros(n_out),
    }


def forward(params, X):
    # 在这里实现前向传播，返回 (H, P)
    H = np.zeros((len(X), params["W1"].shape[1]))
    P = np.full((len(X), params["W2"].shape[1]), 0.1)
    return H, P


def backward(params, X, y, H, P):
    # 在这里实现反向传播，返回各参数的梯度
    return {name: np.zeros_like(value) for name, value in params.items()}


def train(X, y, epochs=30, batch_size=32, lr=0.1, seed=1):
    params = init_params()
    rng = np.random.default_rng(seed)
    for epoch in range(epochs):
        order = rng.permutation(len(X))
        for start in range(0, len(X), batch_size):
            idx = order[start:start + batch_size]
            H, P = forward(params, X[idx])
            grads = backward(params, X[idx], y[idx], H, P)
            for name in params:
                params[name] -= lr * grads[name]
        if epoch % 10 == 0 or epoch == epochs - 1:
            _, P = forward(params, X)
            loss = -np.log(P[np.arange(len(y)), y] + 1e-12).mean()
            print(f"第 {epoch + 1:>2} 轮：loss = {loss:.4f}")
    return params


def predict(params, X):
    return forward(params, X)[1].argmax(axis=1)


params = train(X_train, y_train)
print("测试集准确率：", round(float((predict(params, X_test) == y_test).mean()), 4))
```

```python test
import numpy as _np


def _ref_forward(p, X):
    H = _np.maximum(0, X @ p["W1"] + p["b1"])
    Z = H @ p["W2"] + p["b2"]
    E = _np.exp(Z - Z.max(axis=1, keepdims=True))
    return H, E / E.sum(axis=1, keepdims=True)


def _ref_loss(p, X, y):
    P = _ref_forward(p, X)[1]
    return -_np.log(P[_np.arange(len(y)), y]).mean()


_rng = _np.random.default_rng(42)
_p = {"W1": _rng.normal(0, 0.5, (6, 5)), "b1": _rng.normal(0, 0.1, 5),
      "W2": _rng.normal(0, 0.5, (5, 4)), "b2": _rng.normal(0, 0.1, 4)}
_X = _rng.normal(size=(7, 6))
_y = _rng.integers(0, 4, 7)

_H, _P = forward({k: v.copy() for k, v in _p.items()}, _X)
_H0, _P0 = _ref_forward(_p, _X)
assert _np.shape(_H) == (7, 5), f"H 的形状应为 (样本数, 隐藏单元数) = (7, 5)，实际是 {_np.shape(_H)}"
assert _np.shape(_P) == (7, 4), f"P 的形状应为 (样本数, 类别数) = (7, 4)，实际是 {_np.shape(_P)}"
assert _np.allclose(_H, _H0), "H 不正确：应为 relu(X @ W1 + b1)"
assert _np.allclose(_np.sum(_P, axis=1), 1), "P 的每一行概率之和应为 1，请检查 Softmax"
assert _np.allclose(_P, _P0), "P 不正确：应为 softmax(H @ W2 + b2)"
_Hb, _Pb = forward(_p, _X * 1000)
assert _np.all(_np.isfinite(_Pb)), "输入很大时 P 出现了 nan/inf：计算 Softmax 前请先减去每行的最大值"

_g = backward({k: v.copy() for k, v in _p.items()}, _X, _y, _H0, _P0)
assert isinstance(_g, dict), "backward() 应返回字典"
for _name in ("W1", "b1", "W2", "b2"):
    assert _name in _g, f"梯度字典缺少 {_name!r}"
    assert _np.shape(_g[_name]) == _p[_name].shape, f"{_name} 的梯度形状应为 {_p[_name].shape}，实际是 {_np.shape(_g[_name])}"
for _name in ("W2", "b2", "W1", "b1"):
    _num = _np.zeros_like(_p[_name])
    _it = _np.nditer(_num, flags=["multi_index"])
    for _ in _it:
        _i = _it.multi_index
        _old = _p[_name][_i]
        _p[_name][_i] = _old + 1e-6
        _lp = _ref_loss(_p, _X, _y)
        _p[_name][_i] = _old - 1e-6
        _lm = _ref_loss(_p, _X, _y)
        _p[_name][_i] = _old
        _num[_i] = (_lp - _lm) / 2e-6
    _err = _np.abs(_g[_name] - _num).max() / max(1e-8, _np.abs(_num).max())
    assert _err < 1e-5, f"梯度检验失败：{_name} 的梯度与数值梯度相差太大（相对误差 {_err:.2e}）。" + \
        ("请检查是否除以了样本数 n" if _name in ("W2", "b2") else "请检查 ReLU 的反向传播和 dH = dZ2 @ W2.T")

_params = train(X_train, y_train)
_acc = float((predict(_params, X_test) == y_test).mean())
assert _acc >= 0.93, f"测试集准确率为 {_acc:.3f}，需要达到 0.93"
print(f"✓ 全部测试通过（测试集准确率 {_acc:.3f}）")
```

```python solution
import numpy as np
from sklearn.datasets import load_digits
from sklearn.model_selection import train_test_split

X, y = load_digits(return_X_y=True)
X = X / 16.0
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=0, stratify=y)


def init_params(n_in=64, n_hidden=32, n_out=10, seed=0):
    rng = np.random.default_rng(seed)
    return {
        "W1": rng.normal(0, np.sqrt(2 / n_in), (n_in, n_hidden)),
        "b1": np.zeros(n_hidden),
        "W2": rng.normal(0, np.sqrt(1 / n_hidden), (n_hidden, n_out)),
        "b2": np.zeros(n_out),
    }


def forward(params, X):
    H = np.maximum(0, X @ params["W1"] + params["b1"])
    Z = H @ params["W2"] + params["b2"]
    E = np.exp(Z - Z.max(axis=1, keepdims=True))
    P = E / E.sum(axis=1, keepdims=True)
    return H, P


def backward(params, X, y, H, P):
    n = len(X)
    Y = np.eye(P.shape[1])[y]
    dZ2 = (P - Y) / n
    dH = dZ2 @ params["W2"].T
    dZ1 = dH * (H > 0)
    return {
        "W1": X.T @ dZ1,
        "b1": dZ1.sum(axis=0),
        "W2": H.T @ dZ2,
        "b2": dZ2.sum(axis=0),
    }


def train(X, y, epochs=30, batch_size=32, lr=0.1, seed=1):
    params = init_params()
    rng = np.random.default_rng(seed)
    for epoch in range(epochs):
        order = rng.permutation(len(X))
        for start in range(0, len(X), batch_size):
            idx = order[start:start + batch_size]
            H, P = forward(params, X[idx])
            grads = backward(params, X[idx], y[idx], H, P)
            for name in params:
                params[name] -= lr * grads[name]
        if epoch % 10 == 0 or epoch == epochs - 1:
            _, P = forward(params, X)
            loss = -np.log(P[np.arange(len(y)), y] + 1e-12).mean()
            print(f"第 {epoch + 1:>2} 轮：loss = {loss:.4f}")
    return params


def predict(params, X):
    return forward(params, X)[1].argmax(axis=1)


params = train(X_train, y_train)
print("测试集准确率：", round(float((predict(params, X_test) == y_test).mean()), 4))
```
