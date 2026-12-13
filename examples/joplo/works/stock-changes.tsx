import { work } from '@joplo-app/kit';
import { changes } from '@joplo-app/plugin-ui';

export default work({
  title: '最后两件库存',
  summary: '一个下单时锁库存的模型。两人各订一件，一人付款，另一人取消。',
  draft: true,
  ...changes({
    id: 'stock',
    question: '下单时已锁库存，付款还会再扣一次吗？',
    fields: {
      free: { label: '可购买', initial: 2 },
      held: { label: '已锁定', initial: 0 },
      sold: { label: '已售出', initial: 0 },
    },
    steps: [
      { key: 'reserve', action: '两人各订一件', set: { free: 0, held: 2 }, code: 'reserve(2)', reason: '两件都被锁定，其他人暂时买不到。' },
      { key: 'pay', action: '一人付款', set: { held: 1, sold: 1 }, code: 'confirm(1)', reason: '付款只把一件从锁定转为售出，可购买数量仍为 0。' },
      { key: 'cancel', action: '另一人取消', set: { held: 0, free: 1 }, code: 'release(1)', reason: '未付款的一件解除锁定，回到可购买库存。' },
    ],
  }),
});
