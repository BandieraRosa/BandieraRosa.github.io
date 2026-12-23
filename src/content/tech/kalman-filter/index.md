---
title: "卡尔曼滤波器原理与公式推导"
description: "从递归均值估计与数据融合出发，梳理协方差矩阵、状态空间建模以及卡尔曼滤波器五个核心公式的数学推导与实例。"
pubDate: "2025-07-26"
category: "tech"
tags: ["Kalman Filter", "控制理论"]
series: "卡尔曼滤波器"
seriesOrder: 2
draft: false
toc: true
---
## 递归算法

对于一个数值进行估计，我们会想到取平均值。
$$
\begin{align}
\hat{x}_k &= \frac{1}{k}(z_1 + z_2 + \dots + z_k) \\
&= \frac{1}{k}(z_1 + z_2 + \dots + z_{k-1}) + \frac{1}{k}z_k \\
&= \frac{1}{k}\frac{k-1}{k-1}(z_1 + z_2 + \dots + z_{k-1}) + \frac{1}{k}z_k \\
&= \frac{k-1}{k}\hat{x}_{k-1} + \frac{1}{k}z_k \\
&= \hat{x}_{k-1} - \frac{1}{k}\hat{x}_{k-1} + \frac{1}{k}z_k
\end{align}
$$
即：
$$
\hat x_k = \hat x_{k-1}+\frac{1}{k}(z_k - \hat x_{k-1})
$$
其中 $\hat x_k$ 为当前时刻的估计值，$\hat x_{k-1}$ 为上一时刻的估计值，$z_k$ 为当前时刻的测量值。

可知，随着 $k$ 增加，$\frac{1}{k} \rightarrow 0$，单次新测量值的权重会越来越小。

令 $\frac{1}{k} = K_k$，原式变为：$\hat x_k = \hat x_{k-1}+K_k (z_k - \hat x_{k-1})$

$$
\text{当前的估计值} = \text{上一次的估计值} + \text{系数} \times (\text{当前测量值} - \text{上一次的估计值})
$$

$K_k$ 称为**卡尔曼增益**。

由公式可知，当前时刻的估计值仅与上一时刻的有关，而上一时刻的又与上上时刻的有关，这是一种递归的思想，不必存储大量的历史数据。

为了直观理解 $K_k$ 的权衡作用，先引入两个参数（此处沿用简化的误差尺度来说明直觉；严格由第 2 节最小均方误差推导时，权重比中应使用**方差**而非标准差）：估计误差 $e_{\text{EST}}$——估计值的不确定度，测量误差 $e_{\text{MEA}}$——测量值的不确定度（由传感器决定）。令 $K_k = \frac{e_{\text{EST},k-1}}{e_{\text{EST},k-1}+e_{\text{MEA},k}}$。

讨论：在 $k$ 时刻

1. $e_{\text{EST},k-1} \gg e_{\text{MEA},k}$，此时 $K_k \rightarrow 1$，$\hat x_k \approx z_k$。当 $k-1$ 时刻的估计误差远大于 $k$ 时刻的测量误差时，估计值会趋近于当前测量值。
2. $e_{\text{EST},k-1} \ll e_{\text{MEA},k}$，此时 $K_k \rightarrow 0$，$\hat x_k \approx \hat x_{k-1}$。当测量误差很大时，估计值会趋近于上一次估计值。

例：

- 第一步：计算 $K_k = \frac{e_{\text{EST},k-1}}{e_{\text{EST},k-1}+e_{\text{MEA},k}}$
- 第二步：计算 $\hat x_k = \hat x_{k-1} + K_k(z_k - \hat x_{k-1})$
- 第三步：更新 $e_{\text{EST},k}=(1-K_k)e_{\text{EST},k-1}$

对某物体的长度进行测量：$x=50\text{ mm},\ \hat x_0 = 40\text{ mm},\ e_{\text{EST},0}=5\text{ mm},\ z_1=51\text{ mm},\ e_{\text{MEA},k}=3\text{ mm}$

| $k$          | $z_k$ | $e_{\text{MEA},k}$ (取决于仪器) | $\hat x_k$ | $K_k$  | $e_{\text{EST},k}$ |
| ------------ | ----- | ------------------------------- | ---------- | ------ | ------------------ |
| 0 （初始值） |       | 3                               | 40         |        | 5 （初始不确定度） |
| 1            | 51    | 3                               | 46.875     | 0.625  | 1.875              |
| 2            | 48    | 3                               | 47.308     | 0.3846 | 1.154              |
| 3            |       | 3                               |            |        |                    |

- $k = 1$ 时：$K_1 = \frac{5}{5+3} = 0.625,\ \hat x_1 = 40+0.625(51-40) = 46.875,\ e_{\text{EST},1}=(1-0.625)\times 5=1.875$
- $k = 2$ 时：$K_2=\frac{1.875}{1.875+3}\approx 0.3846,\ \hat x_2=46.875+0.3846(48-46.875)\approx 47.308,\ e_{\text{EST},2}=(1-0.3846)\times 1.875\approx 1.154$
- $k = 3$ 时：……

如此递归更新，最终会看到 $\hat x_k \rightarrow x,\ K_k \rightarrow 0$，且 $e_{\text{EST},k}$ 收敛。

## 数据融合

对于不同传感器的数据进行融合。

例：

对一个物体使用两个秤进行称重，得到测量值 $z_1=30\text{ g},\ z_2=32\text{ g}$，两个秤的标准差为 $\sigma_1=2\text{ g},\ \sigma_2=4\text{ g}$（假设两次测量相互独立），接下来需要对真实值进行估计。

令融合后的估计值 $\hat z = z_1 + K(z_2 - z_1),\ K\in[0,1]$，即当 $K=0$ 时 $\hat z = z_1$，当 $K=1$ 时 $\hat z = z_2$。

求 $K$ 使得标准差 $\sigma_{\hat z}$ 最小，等价于使方差 $\mathrm{Var}(\hat z)=\sigma_{\hat z}^2$ 最小：
$$
\begin{align}
\sigma_{\hat z}^2 &= \mathrm{Var}(z_1 + K(z_2-z_1))\\
&=\mathrm{Var}(z_1-Kz_1+Kz_2)\\
&=\mathrm{Var}((1-K)z_1+Kz_2)\\
&=\mathrm{Var}((1-K)z_1)+\mathrm{Var}(Kz_2) \quad (\text{因 } z_1, z_2 \text{ 独立})\\
&=(1-K)^2\underbrace{\mathrm{Var}(z_1)}_{\sigma^2_1}+K^2\underbrace{\mathrm{Var}(z_2)}_{\sigma^2_2}\\
&=(1-K)^2\sigma^2_1+K^2\sigma^2_2
\end{align}
$$
对其求导并令导数为零：
$$
\begin{align}
\frac{\mathrm{d}\sigma_{\hat z}^2}{\mathrm{d}K}&=0\\
-2(1-K)\sigma^2_1+2K\sigma^2_2&=0\\
-\sigma^2_1+K\sigma^2_1+K\sigma^2_2&=0\\
K&=\frac{\sigma^2_1}{\sigma^2_1+\sigma^2_2}\\
&=\frac{2^2}{2^2+4^2}\\
&=0.2
\end{align}
$$
该方差加权思想与卡尔曼增益（Kalman Filter gain）的推导一致。

最后的估计值为 $\hat z = 30+0.2(32-30)=30.4\text{ g}$，方差为 $\sigma_{\hat z}^2 = (1-0.2)^2\cdot 2^2+0.2^2\cdot 4^2=3.2\text{ g}^2$，标准差为 $\sqrt{3.2} \approx 1.79\text{ g}$。

---

## 协方差矩阵

将方差、协方差在一个矩阵中表现出来，体现变量间的联动关系。

例：

| 球员 ($k$) | 身高 ($x$)              | 体重 ($y$) | 年龄 ($z$)           |
| ---------- | ----------------------- | ---------- | -------------------- |
| 1          | 179                     | 74         | 28                   |
| 2          | 187                     | 80         | 31                   |
| 3          | 175                     | 71         | 33                   |
| 平均值     | $180.3 (\frac{541}{3})$ | $75$       | $30.7(\frac{92}{3})$ |

总体方差为：

- $\mathrm{Var}(x)=\sigma^2_x=\frac{1}{n}\sum_{i=1}^n(x_i-\bar x)^2 = \frac{224}{9} \approx 24.89$
- $\sigma^2_y = 14$
- $\sigma^2_z = \frac{38}{9} \approx 4.22$

总体协方差为（注意协方差记作 $\mathrm{Cov}(x,y)$ 或 $\sigma_{xy}$，而非标准差乘积 $\sigma_x\sigma_y$）：

- $\mathrm{Cov}(x, y)=\sigma_{xy}=\frac{1}{n}\sum_{i=1}^n(x_i-\bar x)(y_i-\bar y) = \frac{168}{9} \approx 18.67$
- $\mathrm{Cov}(x, z)=\sigma_{xz}=-\frac{20}{9} \approx -2.22$
- $\mathrm{Cov}(y, z)=\sigma_{yz}=-\frac{5}{3} \approx -1.67$

协方差的正负决定了变量间的线性相关趋势（例如本例中身高、体重与年龄呈微弱负相关）。

设去中心化样本矩阵 $a$：
$$
a= 
\begin{bmatrix}
x_1 & y_1 & z_1\\
x_2 & y_2 & z_2\\
x_3 & y_3 & z_3
\end{bmatrix}
-\underbrace{
\frac{1}{3}
\begin{bmatrix}
1&1&1\\
1&1&1\\
1&1&1
\end{bmatrix}
\begin{bmatrix}
x_1 & y_1 & z_1\\
x_2 & y_2 & z_2\\
x_3 & y_3 & z_3
\end{bmatrix}
}_{\text{平均值}}
$$
则总体协方差矩阵 $P$：
$$
P=\frac{1}{3}a^Ta
$$
协方差矩阵的对角线元素为各个变量自身的方差，非对角线元素是不同变量之间的协方差。

---

## 状态空间

例如：一个弹簧振动阻尼系统：$m\ddot x + B\dot x + kx = F$

其中 $m\ddot x$ 为惯性力，$B\dot x$ 为阻尼力，$kx$ 为弹簧恢复力，$F$ 为外力（作为输入，接下来以 $u$ 代替）。

首先确定状态变量。对于 $n$ 阶微分方程，常取从 $0$ 阶导数到 $n-1$ 阶导数共 $n$ 个变量作为状态变量（此处 $n=2$）：
$$
\begin{aligned}
x_1 &= x\\
x_2 &= \dot x
\end{aligned}
$$
则：
$$
\begin{align}
\dot x_1 &= x_2\\
\dot x_2 &= \ddot x = \frac{1}{m}(u - B\dot x - kx)=\frac{1}{m}u-\frac{B}{m}x_2-\frac{k}{m}x_1
\end{align}
$$
设测量值：
$$
\begin{aligned}
z_1 &= x = x_1 \quad \text{（位置）}\\
z_2 &= \dot x = x_2 \quad \text{（速度）}
\end{aligned}
$$
化为矩阵形式，则：
$$
\begin{align}
\begin{bmatrix}
\dot x_1\\
\dot x_2
\end{bmatrix}&=
\begin{bmatrix}
0&1\\
-\frac{k}{m}&-\frac{B}{m}
\end{bmatrix}
\begin{bmatrix}
x_1\\
x_2
\end{bmatrix}+
\begin{bmatrix}
0\\
\frac{1}{m}
\end{bmatrix}
u\\
\begin{bmatrix}
z_1\\
z_2
\end{bmatrix}&=
\begin{bmatrix}
1&0\\
0&1
\end{bmatrix}
\begin{bmatrix}
x_1\\
x_2
\end{bmatrix}
\end{align}
$$
接下来进行离散化（记离散化后的系统转移矩阵与输入矩阵仍为 $A, B$，其数值由采样周期 $\Delta T$ 与连续系统矩阵共同决定）：
$$
\begin{align}
X_k&=AX_{k-1}+BU_{k-1}\\
Z_k&=HX_k
\end{align}
$$

---

## 数学推导

我们已经有了离散状态空间方程：
$$
\begin{align}
X_k&=AX_{k-1}+BU_{k-1}\\
Z_k&=HX_k
\end{align}
$$
但在实际系统运行时必然存在未建模扰动，在测量时也必然会有误差。这里引入过程噪声 $W$ 和测量噪声 $V$，方程变为：
$$
\begin{align}
X_k&=AX_{k-1}+BU_{k-1}+ W_{k-1}\\
Z_k&=HX_k+V_k
\end{align}
$$
接下来对状态 $X_k$ 的估计值 $\hat X_k$ 进行推导。

假设 $W$、$V$ 服从零均值高斯分布：$W\sim \mathcal{N}(0,Q)$，其中 $Q$ 为 $W$ 的协方差矩阵（以二维为例）：
$$
\begin{align}
Q = E[W W^T]
&= E\left[
\begin{bmatrix}
w_1\\
w_2
\end{bmatrix}
\begin{bmatrix}
w_1 & w_2
\end{bmatrix}
\right]\\
&= E\left[
\begin{bmatrix}
w_1^2 & w_1w_2\\
w_2w_1 & w_2^2
\end{bmatrix}
\right]
\end{align}
$$
由于零均值有 $E(w_i)=0$：
$$
\begin{align}
\mathrm{Var}(w_i)&=E(w_i^2)-E^2(w_i)=E(w_i^2)\\
\mathrm{Cov}(w_1, w_2)&=E(w_1w_2)-E(w_1)E(w_2)=E(w_1w_2)
\end{align}
$$
则：
$$
Q=
\begin{bmatrix}
\sigma^2_{w_1} & \sigma_{w_1 w_2}\\
\sigma_{w_2 w_1} & \sigma^2_{w_2}
\end{bmatrix}
$$
同理，$V\sim \mathcal{N}(0,R)$，$R$ 为测量噪声的协方差矩阵。

对于 $X_k$，我们无法提前得知随机过程噪声 $W_{k-1}$ 的具体实现，只能基于上一时刻的后验估计 $\hat X_{k-1}$ 计算先验估计：
$$
\hat X_k^-=A\hat X_{k-1}+BU_{k-1}
$$

而在校正阶段，我们希望用实际测量 $Z_k$ 与预测测量 $H\hat X_k^-$ 之间的偏差（称为**新息**，innovation）来修正先验估计：
$$
\hat X_k=\hat X^-_k+K_k(Z_k-H\hat X^-_k)
$$
> 注：若特例假设 $H$ 为可逆正交方阵（$H^{-1}=H^T$，例如 $H=I$），可将观测直接反演为状态测量值 $\hat X_{k,\text{mea}} = H^T Z_k$，从而写成 $\hat X_k = \hat X_k^- + G(\hat X_{k,\text{mea}} - \hat X_k^-)$ 的插值形式；在更一般的线性观测矩阵 $H$（可为非方阵）下，统一写成上式，其中 $K_k$ 为**卡尔曼增益**。

公式直观意义为：**后验估计 = 先验估计 + 增益 × (实际测量 - 预测测量)**。

我们的目标是寻找最优的 $K_k$，使得后验估计 $\hat X_k$ 尽可能接近真实值 $X_k$。

定义后验估计误差 $e_k = X_k - \hat X_k$，其协方差矩阵为：
$$
P_k = E[e_k e_k^T] = E[(X_k - \hat X_k)(X_k - \hat X_k)^T] =
\begin{bmatrix}
\sigma_{e_1}^2 & \sigma_{e_1 e_2}\\
\sigma_{e_2 e_1} & \sigma_{e_2}^2
\end{bmatrix}
$$
我们希望使误差方差之和——即矩阵的迹 $\mathrm{tr}(P_k)=\sigma_{e_1}^2 + \sigma_{e_2}^2$——达到最小。

首先展开 $e_k = X_k - \hat X_k$：
$$
\begin{align}
X_k - \hat X_k &= X_k - \left(\hat X_k^- + K_k(Z_k - H\hat X_k^-)\right)\\
&=X_k - \hat X_k^--K_kZ_k+K_kH\hat X_k^-\\
&=X_k-\hat X_k^- - K_k(HX_k + V_k) + K_kH\hat X_k^-\\
&=(I-K_kH)\underbrace{(X_k - \hat X_k^-)}_{e_k^-} - K_kV_k\\
&=(I-K_kH)e_k^- - K_kV_k
\end{align}
$$
代入 $P_k = E[e_k e_k^T]$，并利用先验误差 $e_k^-$ 与当前时刻测量噪声 $V_k$ 相互独立且 $E[V_k]=0$（故交叉项 $E[e_k^- V_k^T]=0$）：
$$
\begin{align}
P_k&=E\Big[\big((I-K_kH)e_k^- - K_kV_k\big)\big((I-K_kH)e_k^- - K_kV_k\big)^T\Big]\\
&=E\Big[\big((I-K_kH)e_k^- - K_kV_k\big)\big(e_k^{-T}(I-K_kH)^T-V_k^TK_k^T\big)\Big]\\
&=E\Big[(I-K_kH)e_k^-e_k^{-T}(I-K_kH)^T-(I-K_kH)e_k^-V_k^TK_k^T-K_kV_ke_k^{-T}(I-K_kH)^T+K_kV_kV_k^TK_k^T\Big]\\
&=(I-K_kH)\underbrace{E[e_k^-e_k^{-T}]}_{P_k^-}(I-K_kH)^T+K_k\underbrace{E[V_kV_k^T]}_{R}K_k^T\\
&=(P_k^--K_kHP_k^-)(I-H^TK_k^T)+K_kRK_k^T\\
&=P_k^--K_kHP_k^--P_k^-H^TK_k^T+K_kHP_k^-H^TK_k^T+K_kRK_k^T
\end{align}
$$
对上式两边取迹：
$$
\mathrm{tr}(P_k)=
\mathrm{tr}(P_k^-)-\mathrm{tr}(K_kHP_k^-)-\mathrm{tr}(P_k^-H^TK_k^T)+\mathrm{tr}(K_kHP_k^-H^TK_k^T)+\mathrm{tr}(K_kRK_k^T)
$$
利用 $\mathrm{tr}(M^T) = \mathrm{tr}(M)$ 且 $P_k^-$ 对称：
$$
\begin{align}
(P_k^-H^TK_k^T)^T&=K_k(P_k^-H^T)^T\\
&=K_kHP_k^-
\end{align}
$$
故：
$$
\mathrm{tr}(P_k)=
\mathrm{tr}(P_k^-)-2\mathrm{tr}(K_kHP_k^-)+\mathrm{tr}(K_kHP_k^-H^TK_k^T)+\mathrm{tr}(K_kRK_k^T)
$$
为使 $\mathrm{tr}(P_k)$ 最小，对 $K_k$ 求导并令其为零：$\frac{\mathrm{d}\mathrm{tr}(P_k)}{\mathrm{d}K_k}=0$。

利用矩阵迹求导常用结论（可按元素偏导 $\frac{\partial}{\partial A_{ij}}$ 直接展开验证）：
$$
\begin{align}
\frac{\mathrm{d}\,\mathrm{tr}(AB)}{\mathrm{d}A}&=B^T\\
\frac{\mathrm{d}\,\mathrm{tr}(ABA^T)}{\mathrm{d}A}&=A(B+B^T)
\end{align}
$$
因 $H P_k^- H^T$ 与 $R$ 均为对称矩阵，有 $B + B^T = 2B$，于是：
$$
\begin{align}
\frac{\mathrm{d}\,\mathrm{tr}(P_k)}{\mathrm{d}K_k}
= 0 - 2(HP_k^-)^T + 2K_kHP_k^-H^T + 2K_kR &= 0\\
-P_k^-H^T + K_k(HP_k^-H^T + R) &= 0\\
K_k(HP_k^-H^T + R) &= P_k^-H^T
\end{align}
$$
右乘 $(HP_k^-H^T+R)^{-1}$，得到**卡尔曼增益**公式：
$$
K_k = P_k^-H^T(HP_k^-H^T+R)^{-1}
$$

回顾离散状态空间方程：
$$
\begin{align}
X_k&=AX_{k-1}+BU_{k-1}+ W_{k-1} && W_{k-1}\sim \mathcal{N}(0, Q)\\
Z_k&=HX_k+V_k &&V_k\sim \mathcal{N}(0, R)
\end{align}
$$
先验估计与后验估计分别为：
$$
\begin{align}
\hat X_k^-&=A\hat X_{k-1}+BU_{k-1}\\
\hat X_k&=\hat X^-_k+K_k(Z_k-H\hat X^-_k)
\end{align}
$$
其中 $\hat X_k^-$、$Z_k$、$H$ 均已知；为了计算 $K_k$，还需要推导**先验误差协方差矩阵** $P_k^- = E[e_k^- e_k^{-T}]$。

由于：
$$
\begin{align}
e_k^-&=X_k-\hat X_k^-\\
&=AX_{k-1}+BU_{k-1}+W_{k-1}-A\hat X_{k-1}-BU_{k-1}\\
&=A(X_{k-1}-\hat X_{k-1})+W_{k-1}\\
&=Ae_{k-1}+W_{k-1}
\end{align}
$$
结合 $e_{k-1}$ 与过程噪声 $W_{k-1}$ 相互独立且 $E[W_{k-1}]=0$（交叉项 $E[e_{k-1}W_{k-1}^T]=0$），可得：
$$
\begin{align}
P_k^-&= E\Big[(Ae_{k-1}+W_{k-1})(Ae_{k-1}+W_{k-1})^T\Big]\\
&= E\Big[(Ae_{k-1}+W_{k-1})(e_{k-1}^TA^T+W_{k-1}^T)\Big]\\
&= E\Big[Ae_{k-1}e_{k-1}^TA^T+Ae_{k-1}W_{k-1}^T+W_{k-1}e_{k-1}^TA^T+W_{k-1}W_{k-1}^T\Big]\\
&= A E[e_{k-1}e_{k-1}^T] A^T + E[W_{k-1}W_{k-1}^T]\\
&= AP_{k-1}A^T + Q
\end{align}
$$
最后，将最优卡尔曼增益满足的关系 $K_k(HP_k^-H^T + R) = P_k^- H^T$ 代回前面展开的 $P_k$ 表达式，即：
$$
\begin{align}
P_k &= P_k^- - K_kHP_k^- - P_k^-H^TK_k^T + \underbrace{K_k(HP_k^-H^T + R)}_{P_k^-H^T}K_k^T\\
&= P_k^- - K_kHP_k^-\\
&= (I - K_kH)P_k^-
\end{align}
$$
> 注：$(I - K_k H)P_k^-$ 仅在 $K_k$ 取最优卡尔曼增益时成立；数值计算中为了保证对称正定性，有时也会直接采用未化简的约瑟夫（Joseph）形式 $(I-K_kH)P_k^-(I-K_kH)^T + K_k R K_k^T$。

## 完整流程

综上，我们得到了线性卡尔曼滤波器的五个核心公式：

初始化：
$$
\begin{align}
\hat X_0 &= E[X_0]\\
P_0 &= \mathrm{Cov}(X_0)
\end{align}
$$
**预测**阶段：

- 先验状态估计：
  $$
  \hat X_k^- = A\hat X_{k-1} + BU_{k-1}
  $$
- 先验误差协方差：
  $$
  P_k^- = AP_{k-1}A^T + Q
  $$

**更新**阶段：

- 卡尔曼增益：
  $$
  K_k = P_k^-H^T(HP_k^-H^T + R)^{-1}
  $$
- 后验状态估计：
  $$
  \hat X_k = \hat X_k^- + K_k(Z_k - H\hat X_k^-)
  $$
- 更新误差协方差：
  $$
  P_k = (I - K_kH)P_k^-
  $$

## 例

假如有一个人在走路，对于该系统，设置两个状态变量：$x_1$ 为位置，$x_2$ 为速度，采样时间间隔为 $\Delta T$（$k$ 与 $k-1$ 时刻的间隔）。

理想运动学方程为：
$$
\begin{align}
x_{1, k} &= x_{1, k-1} + \Delta T x_{2,k-1}\\
x_{2, k} &= x_{2, k-1}
\end{align}
$$
现实中存在加减速扰动与传感器误差，引入过程噪声 $W_{k-1}\sim \mathcal{N}(0, Q)$ 和测量噪声 $V_k\sim \mathcal{N}(0,R)$。

状态方程：
$$
\begin{align}
x_{1, k} &= x_{1, k-1} + \Delta T x_{2,k-1} + w_{1,k-1}\\
x_{2, k} &= x_{2, k-1} + w_{2, k-1}
\end{align}
$$
测量方程：
$$
\begin{align}
z_{1, k} &= x_{1, k} + v_{1, k}\\
z_{2, k} &= x_{2, k} + v_{2, k}
\end{align}
$$
写成矩阵形式：
$$
\begin{align}
\begin{bmatrix}
x_{1, k}\\
x_{2, k}
\end{bmatrix}
&=
\begin{bmatrix}
1 & \Delta T\\
0 & 1
\end{bmatrix}
\begin{bmatrix}
x_{1, k-1}\\
x_{2, k-1}
\end{bmatrix}
+
\begin{bmatrix}
w_{1, k-1}\\
w_{2,k-1}
\end{bmatrix}\\
X_k &= AX_{k-1} + W_{k-1}\\[6pt]
\begin{bmatrix}
z_{1, k}\\
z_{2, k}
\end{bmatrix}&=
\begin{bmatrix}
1 & 0\\
0 & 1
\end{bmatrix}
\begin{bmatrix}
x_{1, k}\\
x_{2, k}
\end{bmatrix}
+
\begin{bmatrix}
v_{1, k}\\
v_{2, k}
\end{bmatrix}\\
Z_k &= HX_k + V_k
\end{align}
$$
通过不断迭代“预测—更新”，将不完全精确的模型预测与带噪声的传感器测量相融合，即可在最小均方误差意义下得到当前状态的最优估计。
