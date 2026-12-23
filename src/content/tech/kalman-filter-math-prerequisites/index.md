---
title: "卡尔曼滤波器的数学前置知识：特征值与系统线性化"
description: "学习卡尔曼滤波器过程中的数学前置知识，涵盖特征值与特征向量、矩阵对角化解耦、微分方程组求解，以及基于泰勒展开与雅可比矩阵的非线性系统线性化。"
pubDate: "2025-07-25"
category: "tech"
tags: ["Kalman Filter", "线性代数", "控制理论", "Math"]
series: "卡尔曼滤波器"
seriesOrder: 1
draft: false
toc: true
---

## 特征值与特征向量

对于一个给定的线性变换 $A$，其**特征向量** $v$ 经过这个线性变换的作用后，得到的新向量仍然与原来的 $v$ 保持在同一条直线上。即
$$
Av=\lambda v
$$
其中 $\lambda$ 为标量，即特征向量的长度在该变换下的缩放比例，称为**特征值**。

如何求解特征值与特征向量？

假设：
$$
A=
\begin{bmatrix}
1 & 1 \\
4 & -2
\end{bmatrix}
$$
则：
$$
\begin{align}
Av &=\lambda v \\
Av-\lambda v &= 0 \\
(A-\lambda I)v &= 0\\
|A-\lambda I| &= 0\\
\begin{vmatrix}
1 - \lambda & 1 \\
4           & -2 - \lambda 
\end{vmatrix} &= 0\\ 
(1-\lambda)(-2-\lambda)-1\times 4 &= 0\\ \\
\text{解得：}\lambda_1&=2\\ \lambda_2&=-3
\end{align}
$$
带回方程，当 $\lambda_1 = 2$ 时：
$$
\begin{align}
(A-2I)v_1 &= 0\\ 
\begin{bmatrix}
-1 & 1\\ 
4 & -4
\end{bmatrix}
\begin{bmatrix}
v_{11}\\ 
v_{12}
\end{bmatrix} &= 0\\ \\ 
\text{得：}\ v_{11} &= v_{12}\\ 
\text{即：}\ v_1&=
\begin{bmatrix}
1\\
1
\end{bmatrix}
\end{align}
$$
即 $y=x$ 这条直线上除零向量外任意一点为一组特征向量解

同理，当 $\lambda_2=-3$ 时：
$$
v_2=
\begin{bmatrix}
1 \\ 
-4
\end{bmatrix}
$$

应用：将矩阵化为对角矩阵，起**解耦作用**。

由于 $A$ 有两个线性无关的特征向量，故可以对角化。

令 $P=[v_1\ v_2]$，$P$ 称为**过渡矩阵**，

则：
$$
\begin{align}
AP&=
A[v_1\ v_2]\\&=
A
\begin{bmatrix}
v_{11} & v_{21}\\
v_{12} & v_{22}
\end{bmatrix}\\&=
\begin{bmatrix}
A
\begin{bmatrix}
v_{11}\\
v_{12}
\end{bmatrix}\ 
A
\begin{bmatrix}
v_{21}\\
v_{22}
\end{bmatrix}
\end{bmatrix}\\&=
\begin{bmatrix}
\lambda_1
\begin{bmatrix}
v_{11}\\
v_{12}
\end{bmatrix}\ 
\lambda_2
\begin{bmatrix}
v_{21}\\
v_{22}
\end{bmatrix}
\end{bmatrix}\\&=
\begin{bmatrix}
\lambda_1 v_{11} & \lambda_2 v_{21}\\
\lambda_1 v_{12} & \lambda_2 v_{22}
\end{bmatrix}\\&=
\begin{bmatrix}
v_{11} & v_{21}\\
v_{12} & v_{22}
\end{bmatrix}
\begin{bmatrix}
\lambda_1 & 0\\
0 & \lambda_2
\end{bmatrix}\\&=
P\Lambda
\end{align}
$$
得：
$$
P^{-1}AP=\Lambda
$$
其中 $\Lambda$ 称为**对角矩阵**

考虑微分方程组：
$$
\begin{align}
&\begin{matrix}
\frac{dx_1}{dt} &=& x_1 + x_2\\
\frac{dx_2}{dt} &=& 4x_1 - 2x_2
\end{matrix}\\
\Rightarrow&
\frac{d}{dt}
\begin{bmatrix}
x_1\\
x_2
\end{bmatrix}=
\begin{bmatrix}
1 & 1\\
4 & -2
\end{bmatrix}
\begin{bmatrix}
x_1\\
x_2
\end{bmatrix}
\\ \Rightarrow&
\dot x=Ax
\end{align}
$$

$$
\begin{align}
\text{令：}\ x &= Py\ \text{(基变换)}\\
\dot x &= P\dot y\\
Ax &= APy\\
P\dot y &= APy\\
\dot y &= P^{-1}APy\\
\dot y &= \Lambda y\\
\dot y &= 
\begin{bmatrix}
2 & 0\\
0 & -3
\end{bmatrix}
y\\
&\Rightarrow
\begin{matrix}
&\dot y_1 &=& 2 y_1\\
&\dot y_2 &=& -3y_2
\end{matrix}\\
&\Rightarrow
\begin{matrix}
&y_1 &=& C_1e^{2t}\\
&y_2 &=& C_2e^{-3t}
\end{matrix}\\
\text{则：}x&=Py\\&=
\begin{bmatrix}
1 & 1\\
1 & -4
\end{bmatrix}
\begin{bmatrix}
C_1e^{2t}\\
C_2e^{-3t}
\end{bmatrix}\\&=
\begin{bmatrix}
C_1e^{2t} &+& C_2e^{-3t}\\
C_1e^{2t} &-& 4C_2e^{-3t}
\end{bmatrix}
\end{align}
$$

注：令 $x=Py$ 作为基变换，相当于以 $v_1,\ v_2$ 作为新的坐标轴方向，将 $x_1,\ x_2$ 之间的关系简化解耦了。

总结：

- 特征值与特征向量的定义，$Av = \lambda v$ 在一条直线上

- 如何求解 $\lambda$ 与 $v$

- $P^{-1}AP = \Lambda$，过渡矩阵 $P=[v_1\ v_2\ \dots],\ \Lambda$ 为对角矩阵，元素为依次排列的特征值 $\lambda$

- 应用：解微分方程组。

  $$
  \begin{aligned}
  \dot x &= Ax \\
  \Rightarrow x &= Py \\
  \Rightarrow \dot y &= \Lambda y
  \end{aligned}
  $$

  最后反解出 $x$。

很多时候无需解出方程，可通过判断特征值符号与性质来判断系统稳定性与表现。

对于微分方程组 $\dot x=Ax$，系统的“不动点”是原点 $\mathbf{x}=0$。

如果所有特征值的实部都**小于零**，那么任何初始状态最终都会衰减到原点，系统是**稳定**的。

如果至少有一个特征值的实部**大于零**，那么存在一些初始状态会导致解趋向于无穷大，系统是**不稳定**的。

如果特征值有虚部，代表系统存在**振荡**行为。

## 线性化

线性系统：应符合叠加原理。

若对于系统 $\dot x = f(x)$，有：

- $x_1,\ x_2$ 是解
- $x_3 = k_1x_1 + k_2x_2\ (k_1,\ k_2 \text{为常数})$
- $x_3$ 是解

则该系统为线性的。

例：
$$
\begin{align}
\ddot x + 2\dot x + \sqrt 2x &= 0 \quad (1)\\
\ddot x + 2\dot x + \sqrt 2x^2 &= 0 \quad (2)\\
\ddot x + \sin\dot x + \sqrt 2x &= 0 \quad (3)
\end{align}
$$
(1) 线性，(2) 第三项非线性，(3) 第二项非线性。

要线性化一个系统，要用到泰勒级数/泰勒展开。

$f(x)=f(x_0)+\frac{f'(x_0)}{1!}(x-x_0)+\frac{f''(x_0)}{2!}(x-x_0)^2+\dots + \frac{f^{(n)}(x_0)}{n!}(x-x_0)^n$

若 $x-x_0 \rightarrow 0$，则高阶项 $(x-x_0)^n\ (n \ge 2)$ 可以忽略。

则：
$$
\begin{align}
f(x) &\approx f(x_0)+f'(x_0)(x-x_0)\\
&= f(x_0) - f'(x_0)x_0 + f'(x_0)x \\
&= k_2x+b \quad (\text{其中 } k_2 = f'(x_0), b = f(x_0) - f'(x_0)x_0)
\end{align}
$$
这就是线性化的过程。

为什么泰勒展开可以线性化？因为泰勒展开的第 0 项为常数，第一项为线性项，第二三四项为高次项。

取前两项作为近似结果，得到的就是线性的函数。

**例一：**将 $f(x)=\sin x$ 在 $x_0=0$ 附近线性化。
$$
\begin{align}
f(x) &\approx f(x_0) + f'(x_0)(x-x_0) \\
\text{因为 } f(x) &= \sin x,\ f'(x) = \cos x \\
\text{所以 } f(0) &= \sin 0 = 0,\ f'(0) = \cos 0 = 1 \\
f(x) &\approx 0 + 1 \cdot (x-0) \\
f(x) &\approx x
\end{align}
$$

**Check：**

当 $x = \frac{\pi}{6}$（即 30°）时：

- 精确值：$f(\frac{\pi}{6}) = \sin \frac{\pi}{6} = 0.5$
- 近似值：$x = \frac{\pi}{6} \approx \frac{3.14159}{6} \approx 0.5236$

只有在 $x$ 与 $x_0$ 非常接近时，才可以忽略展开的平方项，这样的线性化是局部的线性化而非全局的，当线性化的区域越接近于线性化的这个点 ($x_0$)，准确率越高。

---

**例二：**对于：$\ddot x + \dot x + \frac 1 x = 1$ 在平衡点附近线性化

1. **寻找平衡点：**

   $\ddot x = \dot x = 0 \Rightarrow \frac 1 x = 1 \Rightarrow x_0 = 1$，此时 $x_0$ 为平衡点

2. **引入偏差变量：**

   在 $x_0$ 附近进行线性化，引入 $x_\delta = x_0 + x_d$，$x_d$ 为对于 $x_0$ 的微小偏差

   带入原式：$\ddot x_\delta + \dot x_\delta + \frac{1}{x_\delta} = 1$，则 $\frac 1 {x_\delta}$ 为非线性项，令 $f(x)=\frac{1}{x_\delta}$，在 $x_0 = 1$ 处进行线性化。

3. **线性化非线性项：**

   由泰勒展开：

$$
\begin{align}
&&f(x) &\approx f(x_0) + f'(x_0)(x-x_0)\\
\text{又:}&&f'(x) &= \frac{d}{dx} \left( \frac{1}{x} \right) = -\frac{1}{x^2}\\
\text{则:}&&f'(x_0)&=-1\\
\text{又:}&&x_\delta&=x_0 + x_d\\
\text{则:}&&f(x_\delta)&=1-x_d\\
&&\frac{1}{x_\delta}&=1-x_d
\end{align}
$$

   即：当 $x_\delta$ 非常接近 $1$ 时，$\frac{1}{x_\delta}$ 的关系可以被 $1-x_d$ 近似，可以用其代替非线性关系

4. **得到线性化方程：**

   带入原微分方程得：

$$
\begin{align}
\ddot x_d+\dot x_d+(1-x_d)&=1\\
\ddot x_d+\dot x_d - x_d &= 0
\end{align}
$$

---

**多维系统线性化：**

对于二维系统：
$$
\begin{matrix}
\dot x = f(x,y)\\
\dot y = g(x,y)
\end{matrix}
\Rightarrow 
\begin{matrix}
\dot x = f(x_0,y_0) = 0\\
\dot y = g(x_0,y_0) = 0
\end{matrix}
\Rightarrow
(x_0, y_0)
$$
在平衡点 $(x_0, y_0)$ 附近引入偏差变量：
$$
\begin{matrix}
x_\delta=x_0+x_d\\
y_\delta=y_0+y_d
\end{matrix}
\Rightarrow
\begin{matrix}
\dot x_\delta = \dot x_d\\
\dot y_\delta = \dot y_d
\end{matrix}
$$
对 $f(x,y)$ 和 $g(x,y)$ 在 $(x_0, y_0)$ 点进行多元泰勒展开，并只保留到一阶项：
$$
f(x,y) = f(x_0, y_0) + \left. \frac{\partial f}{\partial x} \right|_{(x_0,y_0)} (x - x_0) + \left. \frac{\partial f}{\partial y} \right|_{(x_0,y_0)} (y - y_0)
$$

$$
g(x,y) = g(x_0, y_0) + \left. \frac{\partial g}{\partial x} \right|_{(x_0,y_0)} (x - x_0) + \left. \frac{\partial g}{\partial y} \right|_{(x_0,y_0)} (y - y_0)
$$

代入原状态方程，并利用 $f(x_0, y_0)=0, g(x_0, y_0)=0$ 以及 $x_\delta-x_0=x_d, y_\delta-y_0=y_d$，得到：
$$
\begin{align}
\dot x_\delta = \dot x_d 
&= f(x_0, y_0) + \left. \frac{\partial f}{\partial x} \right|_{(x_0,y_0)} (x - x_0) + \left. \frac{\partial f}{\partial y} \right|_{(x_0,y_0)} (y - y_0)\\
&= \left. \frac{\partial f}{\partial x} \right|_{(x_0,y_0)}  x_d +  \left. \frac{\partial f}{\partial y} \right|_{(x_0,y_0)}  y_d\\
\dot y_\delta = \dot y_d 
&= g(x_0, y_0) + \left. \frac{\partial g}{\partial x} \right|_{(x_0,y_0)} (x - x_0) + \left. \frac{\partial g}{\partial y} \right|_{(x_0,y_0)} (y - y_0)\\
&= \left. \frac{\partial g}{\partial x} \right|_{(x_0,y_0)}  x_d +  \left. \frac{\partial g}{\partial y} \right|_{(x_0,y_0)}  y_d
\end{align}
$$
这是一个关于微小偏差 $(x_d,y_d)$ 的线性常微分方程组。

写成雅可比矩阵：
$$
\begin{bmatrix}
\dot x_d\\
\dot y_d
\end{bmatrix}
=
\left.
\begin{bmatrix}
\frac{\partial f}{\partial x} & \frac{\partial f}{\partial y}\\
\frac{\partial g}{\partial x} & \frac{\partial g}{\partial y}
\end{bmatrix}
\right|_{x_0,y_0}
\begin{bmatrix}
x_d\\
y_d
\end{bmatrix}
\Rightarrow
\dot X_d=J(x_0,y_0)X_d
$$

其中
$$
\begin{aligned}
X_d &=
\begin{bmatrix}
x_d\\
y_d
\end{bmatrix} \\
J &=
\begin{bmatrix}
\frac{\partial f}{\partial x} & \frac{\partial f}{\partial y}\\
\frac{\partial g}{\partial x} & \frac{\partial g}{\partial y}
\end{bmatrix}
\end{aligned}
$$

**再次分析例二：** $\ddot x + \dot x + \frac 1 x = 1$

1. **建立状态空间方程：**
   选择状态变量 $x_1 = x,\ x_2 = \dot x$。
   $$
   \begin{cases}
   \dot x_1 = x_2 & (= f(x_1, x_2)) \\
   \dot x_2 = \ddot x = 1 - \frac{1}{x_1} - x_2 & (= g(x_1, x_2))
   \end{cases}
   $$

2. **找到平衡点：**
   令 $\dot x_1 = 0,\ \dot x_2 = 0$，得 $x_2=0$ 且 $1 - \frac{1}{x_1} - x_2 = 0$。
   解得平衡点 $(x_{10}, x_{20}) = (1, 0)$。

3. **计算雅可比矩阵** $J$：
   $$
   J =
   \begin{bmatrix}
   \frac{\partial f}{\partial x_1} & \frac{\partial f}{\partial x_2}\\
   \frac{\partial g}{\partial x_1} & \frac{\partial g}{\partial x_2}
   \end{bmatrix}
   =
   \begin{bmatrix}
   0 & 1\\
   \frac{1}{x_1^2} & -1
   \end{bmatrix}
   $$

4. **在平衡点处求值：**

   $$
   J(1,0) =
   \begin{bmatrix}
   0 & 1\\
   \frac{1}{1^2} & -1
   \end{bmatrix}
   =
   \begin{bmatrix}
   0 & 1\\
   1 & -1
   \end{bmatrix}
   $$

5. **写出线性化方程：**

   令偏差 $x_{1d} = x_1 - 1,\ x_{2d} = x_2 - 0$。

   $$
   \begin{bmatrix}
   \dot x_{1d}\\
   \dot x_{2d}
   \end{bmatrix}
   =
   \begin{bmatrix}
   0 & 1\\
   1 & -1
   \end{bmatrix}
   \begin{bmatrix}
   x_{1d}\\
   x_{2d}
   \end{bmatrix}
   $$

   $$
   \begin{align}
   \dot x_{1d} &= x_{2d} \\
   \dot x_{2d} &= x_{1d} - x_{2d}
   \end{align}
   $$

   因为 $x_{1d}$ 就是之前的 $x_d$，而 $x_{2d} = \dot x_{1d} = \dot x_d$，代入第二个式子：
   $$
   \ddot x_d = x_d - \dot x_d \Rightarrow \ddot x_d + \dot x_d - x_d = 0
   $$

总结：

公式：$f(x) = f(x_0) + f'(x_0)(x-x_0),\ x-x_0\rightarrow0$
$$
\begin{bmatrix}
\dot x_d\\
\dot y_d
\end{bmatrix}
=
\left.
\begin{bmatrix}
\frac{\partial f}{\partial x} & \frac{\partial f}{\partial y}\\
\frac{\partial g}{\partial x} & \frac{\partial g}{\partial y}
\end{bmatrix}
\right|_{x=x_0,y=y_0}
\begin{bmatrix}
x_d\\
y_d
\end{bmatrix}
$$
对于多变量系统，步骤：

1. [建立状态空间方程](#建立状态空间方程)
2. 找到[平衡点](#平衡点)
3. 计算[雅可比矩阵](#雅可比矩阵)
4. 在平衡点处求得线性系统的系数矩阵
5. 写出关于偏差的线性化方程

### 建立状态空间方程

目的是将一个 $n$ 阶微分方程转换为 $n$ 个一阶微分方程组。

以 $\ddot x + \dot x + \frac 1 x = 1$ 为例：

1. **选择状态变量**

   通常选择系统中的变量及其导数，直到 $(n-1)$ 阶导数，作为状态变量。

   在这里我们选择 $x = x$，$y = \dot x$ 作为状态变量

2. **建立状态方程**

   目标是写出形如 $\dot x = \dots$ 和 $\dot y = \dots$ 的两个方程，且右边只能包含 $x$、$y$ 和外部输入。

   第一个状态方程为 $\dot x = y$

   要求解第二个状态方程（$\dot y$），就得对于 $y=\dot x$ 两边求导并带入原式，得 $\dot y = \ddot x = 1 - \frac 1 x - y$。

3. **组合状态空间**

   即将状态方程组合到一起，构成这个系统的状态空间表达：
   $$
   \begin{align}
   \dot x &= y\\
   \dot y &= 1 - \frac 1 x - y
   \end{align}
   $$

### 平衡点

为使得系统能够保持不变的状态，对于一个微分方程描述的系统（如 $\dot x = f(x)$），平衡点 $x_0$ 为系统变化率为 0 的点，即 $f(x)=0$ 的解，系统一旦处于平衡点，若没有外部干扰，将一直静止。

整个系统的状态最终可能趋近于一个平衡点，或是从一个平衡点向外发散。

### 雅可比矩阵

雅可比矩阵是单变量函数导数在多变量函数中的推广。

对于一个单变量函数，其导数为一个标量，但对于一个接受多个输入并产生多个输出的向量函数，其变化是多维度的。

雅可比矩阵包含了这个向量函数所有输出相对于所有输入的一阶偏导数。

在上述例子中，雅可比矩阵充当了标准线性系统 $\dot x = Ax$ 中的 $A$。

雅可比矩阵的作用就是将一个非线性的耦合的多变量系统，在局部近似为一个更易分析的线性系统。
