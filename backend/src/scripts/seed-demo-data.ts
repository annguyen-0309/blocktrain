import mongoose from 'mongoose';
import { env } from '../config/env';
import { Batch } from '../models/batch.model';
import { Block } from '../models/block.model';
import { User } from '../models/user.model';
import { blockchainService } from '../services/blockchain.service';
import { BlockData, Stage } from '../types';

const farmerId = 'demo-data';

const coffee = [
  ['Ca phe Arabica Cau Dat', 'Lam Dong', 'Arabica Catimor'],
  ['Ca phe Robusta Buon Ma Thuot', 'Dak Lak', 'Robusta TR4'],
  ['Ca phe Arabica Son La', 'Son La', 'Arabica Typica'],
  ['Ca phe Robusta Gia Lai', 'Gia Lai', 'Robusta TRS1'],
  ['Ca phe Arabica Kon Tum', 'Kon Tum', 'Arabica Catimor'],
];

const fruit = [
  ['Xoai Cat Chu Cao Lanh', 'Dong Thap', 'Xoai Cat Chu'],
  ['Thanh long ruot do Binh Thuan', 'Binh Thuan', 'Thanh long ruot do'],
  ['Buoi Da Xanh Ben Tre', 'Ben Tre', 'Buoi Da Xanh'],
  ['Chuoi gia Nam My', 'Dong Nai', 'Chuoi gia'],
  ['Dau tay Da Lat', 'Lam Dong', 'Dau tay New Zealand'],
];

const stages: Stage[] = ['GIEO_TRONG', 'THU_HOACH', 'DONG_GOI', 'PHAN_PHOI'];

function buildBlocks(batchCode: string, productName: string, region: string, seed: string, index: number) {
  const baseDate = new Date(Date.UTC(2026, 0, 5 + index));
  const harvestDate = new Date(Date.UTC(2026, 7, 10 + index));
  const packageDate = new Date(Date.UTC(2026, 7, 15 + index));
  const expiryDate = new Date(Date.UTC(2026, 8, 15 + index));
  const date = (value: Date) => value.toISOString().slice(0, 10);
  const data: BlockData[] = [
    {
      actor: `Nong ho lien ket ${region}`,
      'Giong cay': seed,
      'Ma vung trong': `VN-${region.slice(0, 2).toUpperCase()}-${String(1000 + index)}`,
      'Ten trang trai': `Trang trai ${productName} ${index + 1}`,
      'Ngay xuong giong': date(baseDate),
      'Chung nhan VietGAP': `VietGAP-DEMO-${String(index + 1).padStart(3, '0')}`,
    },
    {
      actor: `To thu hoach ${region}`,
      'Ngay thu hoach': date(harvestDate),
      'San luong (kg)': 400 + index * 35,
      'Ket qua kiem nghiem du luong thuoc BVTV': 'Dat',
      'Ten don vi thu hoach': `Hop tac xa ${region}`,
    },
    {
      actor: `Co so dong goi ${region}`,
      'Co so dong goi': `Nha may so che ${region}`,
      'Quy cach dong goi': productName.includes('Ca phe') ? 'Tui kraft van mot chieu 500g' : 'Thung carton 5kg co lot xop',
      'Ngay dong goi': date(packageDate),
      'Han su dung': date(expiryDate),
      'Nhiet do kho lanh': productName.includes('Ca phe') ? 22 : 6,
    },
    {
      actor: 'Don vi van chuyen demo',
      'Don vi van chuyen': 'Logistics Nong san Viet',
      'Bien so xe': `51D-${String(100 + index).padStart(3, '0')}.26`,
      'Nhiet do van chuyen trung binh': productName.includes('Ca phe') ? 24 : 8,
      'Sieu thi/Diem ban len ke': 'Sieu thi Nong san Sach Demo',
    },
  ];

  let previousHash = '0';
  return stages.map((stage, blockIndex) => {
    const timestamp = new Date(Date.UTC(2026, 0, 5 + index + blockIndex * 30, 8 + blockIndex, 0, 0)).toISOString();
    const block = blockchainService.mineBlock({
      index: blockIndex,
      timestamp,
      batchCode,
      stage,
      data: data[blockIndex],
      previousHash,
      nonce: 0,
    });
    previousHash = block.hash;
    return block;
  });
}

async function seedDemoData(): Promise<void> {
  await mongoose.connect(env.mongoUri);
  const logistics = await User.findOne({ username: 'logistics', role: 'LOGISTICS' }).lean();
  if (!logistics) throw new Error('Chưa có tài khoản logistics. Hãy chạy npm run seed trước.');
  const logisticsId = logistics._id.toString();
  const oldBatches = await Batch.find({ farmerId }).select('batchCode').lean();
  await Block.deleteMany({ batchCode: { $in: oldBatches.map((batch) => batch.batchCode) } });
  await Batch.deleteMany({ farmerId });

  let created = 0;
  for (const [group, products] of [['COF', coffee], ['FRU', fruit]] as const) {
    for (const [productName, region, seed] of products) {
      for (let variant = 1; variant <= 5; variant += 1) {
        const index = created;
        const batchCode = `DEMO-2026-${group}-${String(created + 1).padStart(2, '0')}`;
        const blocks = buildBlocks(batchCode, productName, region, seed, index);
        await Batch.create({
          batchCode,
          productName: `${productName} Lo ${variant}`,
          category: group === 'COF' ? 'Ca phe' : 'Hoa qua',
          owner: `Hop tac xa ${region}`,
          standard: 'VietGAP (du lieu demo)',
          farmerId,
          logisticsId,
        });
        await Block.insertMany(blocks);
        created += 1;
      }
    }
  }

  console.log(`Demo data seeded: ${created} batches, ${created * 4} blocks.`);
  await mongoose.disconnect();
}

seedDemoData().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
