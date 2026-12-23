---
title: "扩展卡尔曼滤波器"
description: "针对非线性状态空间系统，基于一阶泰勒展开与雅可比矩阵推导扩展卡尔曼滤波器的先验传播、协方差更新及完整递推流程。"
pubDate: "2025-07-27"
category: "tech"
tags: ["Kalman Filter", "控制理论"]
series: "卡尔曼滤波器"
seriesOrder: 3
draft: false
toc: true
---

## 非线性系统与局部线性化

卡尔曼滤波器是最优的线性滤波器，在非线性系统中，没有办法用线性的状态空间方程表达，只能以如下形式表达：
$$
\begin{align}
X_k &= f(X_{k-1}, U_{k-1}) + W_{k-1}\\
Z_k &= h(X_k) + V_k
\end{align}
$$
其中 $f$、$h$ 为非线性函数。然而，正态分布的随机变量通过非线性系统后就不再是正态的了，因此我们需要借助一阶泰勒展开对其进行局部线性化：
$$
f(x)\approx f(x_0)+\left.\frac{\partial f}{\partial x}\right|_{x=x_0}(x-x_0)
$$
看得出来，若要线性化一个系统，我们需要在真实工作点附近展开；但由于系统存在不确定性与误差，我们无法得知真实状态点。因此对于状态转移函数 $f(X_{k-1}, U_{k-1})$，我们在上一时刻的后验估计值 $\hat X_{k-1}$——即当前已知的最佳估计值附近进行线性化：
$$
X_k \approx f(\hat X_{k-1}, U_{k-1}) + \underbrace{J_{k-1}}_{\left.\frac{\partial f}{\partial X}\right|_{X=\hat X_{k-1}}}(X_{k-1} - \hat X_{k-1}) + W_{k-1}
$$
对于观测函数 $h(X_k)$，则在当前时刻的先验估计值 $\hat X_k^-$ 附近线性化：
$$
Z_k \approx h(\hat X_k^-)+\underbrace{H_k}_{\left.\frac{\partial h}{\partial X}\right|_{X=\hat X_k^-}}(X_k-\hat X_k^-) + V_k
$$

**先验估计**（直接使用非线性状态方程递推预测）：
$$
\hat X_k^- = f(\hat X_{k-1}, U_{k-1})
$$

**先验误差协方差**：

首先计算先验估计误差：
$$
\begin{align}
e_k^- &= X_k - \hat X_k^- && (1)\\
X_k &\approx f(\hat X_{k-1}, U_{k-1}) + J_{k-1}(X_{k-1} - \hat X_{k-1}) + W_{k-1} && (2)\\
\hat X_k^- &= f(\hat X_{k-1}, U_{k-1}) && (3)\\
\Rightarrow e_k^- &\approx J_{k-1}e_{k-1}+W_{k-1}
\end{align}
$$
协方差传播（利用 $e_{k-1}$ 与过程噪声 $W_{k-1}$ 相互独立且零均值）：
$$
\begin{align}
P_{k}^- &= E[e_k^-e_k^{-T}]\\
&\approx E\big[(J_{k-1}e_{k-1}+W_{k-1})(J_{k-1}e_{k-1}+W_{k-1})^T\big]\\
&= J_{k-1}E[e_{k-1}e_{k-1}^T]J_{k-1}^T+E[W_{k-1}W_{k-1}^T]\\
&= J_{k-1}P_{k-1}J_{k-1}^T+Q_{k-1}
\end{align}
$$

**后验误差协方差**：

后验估计误差：
$$
\begin{align}
e_k &= X_k - \hat X_k\\
&= X_k - \hat X_k^--K_k\big(Z_k - h(\hat X_k^-)\big)\\
&\approx e_k^- - K_kH_ke_k^--K_kV_k\\
&= (I-K_kH_k)e_k^--K_kV_k
\end{align}
$$

则后验误差协方差（利用 $e_k^-$ 与测量噪声 $V_k$ 相互独立且零均值）：
$$
\begin{align}
P_k &= E[e_ke_k^T]\\
&\approx E\Big[\big((I-K_kH_k)e_k^--K_kV_k\big)\big((I-K_kH_k)e_k^--K_kV_k\big)^T\Big]\\
&= E\Big[\big((I-K_kH_k)e_k^--K_kV_k\big)\big(e_k^{-T}(I-H_k^TK_k^T)-V_k^TK_k^T\big)\Big]\\
&= E\big[(I-K_kH_k)e_k^-e_k^{-T}(I-H_k^TK_k^T)-(I-K_kH_k)e_k^-V_k^TK_k^T-K_kV_ke_k^{-T}(I-H_k^TK_k^T)+K_kV_kV_k^TK_k^T\big]\\
&= E\big[(I-K_kH_k)e_k^-e_k^{-T}(I-H_k^TK_k^T)\big]-E\big[(I-K_kH_k)e_k^-V_k^TK_k^T\big]-E\big[K_kV_ke_k^{-T}(I-H_k^TK_k^T)\big]+E[K_kV_kV_k^TK_k^T]\\
&= \underbrace{(I-K_kH_k)P_k^-(I-H_k^TK_k^T) + K_kR_kK_k^T}_{\text{协方差更新的 Joseph 形式}}\\
&= P_k^--K_kH_kP_k^--P_k^-H_k^TK_k^T+K_k(H_kP_k^-H_k^T+R_k)K_k^T
\end{align}
$$

**求解最优增益**：

为了最小化 $P_k$ 的迹，对 $K_k$ 求偏导并令其为 $0$：
$$
\frac{\partial\,\mathrm{tr}(P_k)}{\partial K_k}=-2P_k^-H_k^T+2K_k(H_kP_k^-H_k^T+R_k)=0
$$
则最优卡尔曼增益为：
$$
K_k=P_k^-H_k^T(H_kP_k^-H_k^T+R_k)^{-1}
$$

**状态更新**：

利用最优增益更新状态：
$$
\hat X_k = \hat X_k^- + K_k\big[Z_k-h(\hat X_k^-)\big]
$$
- 若 $K_k$ 较大，说明测量噪声较小，更新时更信任测量值；
- 若 $K_k$ 较小，说明先验预测误差较小，更新时更信任预测值。

**协方差更新**：

将最优增益代入 $P_k$，可得：
$$
P_k = (I-K_kH_k)P_k^-
$$

## 完整流程

初始化：
$$
\begin{align}
\hat X_0 &= E[X_0]\\
P_0 &= \mathrm{Cov}(X_0)
\end{align}
$$

**预测**阶段：

- 状态雅可比矩阵：
  $$
  J_{k-1} = \left.\frac{\partial f}{\partial X}\right|_{X=\hat X_{k-1}}
  $$
- 先验估计：
  $$
  \hat X_k^- = f(\hat X_{k-1}, U_{k-1})
  $$
- 先验误差协方差：
  $$
  P_k^- = J_{k-1}P_{k-1}J_{k-1}^T + Q_{k-1}
  $$

**更新**阶段：

- 观测雅可比矩阵：
  $$
  H_k = \left.\frac{\partial h}{\partial X}\right|_{X=\hat X_k^-}
  $$
- 卡尔曼增益：
  $$
  K_k = P_k^-H_k^T(H_kP_k^-H_k^T+R_k)^{-1}
  $$
- 后验估计：
  $$
  \hat X_k = \hat X_k^-+K_k\big(Z_k-h(\hat X_k^-)\big)
  $$
- 更新误差协方差：
  $$
  P_k = (I-K_kH_k)P_k^-
  $$
