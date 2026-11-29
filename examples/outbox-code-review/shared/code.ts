/**
 * 虚构代码变更样本（对应规范 §16）：
 * - V_OLD：先直接更新订单状态，再向事件总线发布事件（存在崩溃丢失窗口）；
 * - V_NEW：最小 diff，改为同一数据库事务内更新订单状态并写入 outbox_events 表。
 * 注意：本代码仅为虚构审查 Fixture，不是真实仓库提交。
 */

export const V_OLD = `// 虚构样本 · src/orders/confirm.ts（变更前）
export async function confirmOrder(orderId: string) {
  await db.orders.update({
    where: { id: orderId },
    data: { status: 'PAID' },
  });
  // 故障窗口：此处若进程崩溃或网络中断，事件永久丢失
  await eventBus.publish('order.paid', { orderId });
}`;

export const V_NEW = `// 虚构样本 · src/orders/confirm.ts（变更后：事务 + Outbox）
export async function confirmOrder(orderId: string) {
  await db.transaction(async (tx) => {
    await tx.orders.update({
      where: { id: orderId },
      data: { status: 'PAID' },
    });
    await tx.outboxEvents.insert({
      topic: 'order.paid',
      payload: { orderId },
      status: 'PENDING',
    });
  });
}`;
