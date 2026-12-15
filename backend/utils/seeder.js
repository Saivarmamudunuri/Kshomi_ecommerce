const bcrypt = require('bcryptjs');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');

const sampleProducts = [
  {
    title: 'Kshoni Sacred Mandala Handcrafted Canvas Bag',
    description: '100% organic 450 GSM unbleached cotton canvas bag featuring an intricate gold and terracotta spiritual mandala print. Equipped with reinforced dual handles, zippered inner pocket, and brass key clasp.',
    category: 'Hand Bags',
    price: 699,
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08XYZ1234?tag=kshoni-21',
    likesCount: 142,
    salesCount: 88,
    isFeatured: true,
    badge: 'Bestseller'
  },
  {
    title: 'Golden Sunflower Artisanal Cotton Canvas Tote',
    description: 'Vibrant hand-screenprinted golden sunflower design on premium natural eco-beige canvas. Made with azo-free eco-friendly dyes and sturdy cotton webbing straps for effortless daily style.',
    category: 'Carry Bags',
    price: 549,
    imageUrl: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08ABC5678?tag=kshoni-21',
    likesCount: 215,
    salesCount: 134,
    isFeatured: true,
    badge: 'Staff Pick'
  },
  {
    title: 'Kshoni Earthy Botanica Insulated Jute Lunch Bag',
    description: 'Thermal foil insulated eco-jute lunch tote with water-resistant inner lining. Perfectly sized for 3-tier steel tiffins and water bottle, featuring a botanical leaf print and wooden button toggle.',
    category: 'Lunch Bags',
    price: 449,
    imageUrl: 'https://images.unsplash.com/photo-1598532163257-ae3c6b2524b6?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08DEF9012?tag=kshoni-21',
    likesCount: 98,
    salesCount: 112,
    isFeatured: true,
    badge: 'Eco Essential'
  },
  {
    title: 'Heavy-Duty Jumbo Farmer Market Large Carry Bag',
    description: 'Expansive 28L volume tote crafted from heavy 16oz laminated organic canvas with triple-stitched gusseted bottom. Holds up to 20kg of groceries, produce, or travel essentials without strain.',
    category: 'Large Carry Bags',
    price: 799,
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08GHI3456?tag=kshoni-21',
    likesCount: 178,
    salesCount: 156,
    isFeatured: true,
    badge: 'Heavy Duty'
  },
  {
    title: 'Divine Ganesha Minimalist Art Canvas Hand Bag',
    description: 'Contemporary one-line Ganesha silhouette printed with terracotta & charcoal soy ink on rich ivory duck canvas. Features magnetic snap closure and soft padded shoulder straps.',
    category: 'Hand Bags',
    price: 649,
    imageUrl: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08JKL7890?tag=kshoni-21',
    likesCount: 189,
    salesCount: 95,
    isFeatured: false,
    badge: 'Spiritual Art'
  },
  {
    title: 'Kshoni Folk Tree of Life Dual-Tone Carry Bag',
    description: 'Inspired by traditional Madhubani folklore, this durable tote celebrates biodiversity with a stylized tree of life print. Deep forest green bottom panel protects against dirt and wear.',
    category: 'Carry Bags',
    price: 599,
    imageUrl: 'https://images.unsplash.com/photo-1591561954557-26941169b49e?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08MNO1234?tag=kshoni-21',
    likesCount: 164,
    salesCount: 76,
    isFeatured: false,
    badge: 'Artisanal'
  },
  {
    title: 'Rustic Hessian Bento Zip Lunch Bag',
    description: 'Natural woven jute with high-density cotton canvas trim. Full perimeter zipper ensures temperature retention for work and school lunches, with an exterior slip pocket for cutlery.',
    category: 'Lunch Bags',
    price: 399,
    imageUrl: 'https://images.unsplash.com/photo-1607083206869-4c7672e72a8a?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08PQR5678?tag=kshoni-21',
    likesCount: 82,
    salesCount: 64,
    isFeatured: false,
    badge: 'Zero Plastic'
  },
  {
    title: 'Monstera Oasis Weekend Large Carry Bag',
    description: 'Generously proportioned weekend canvas tote printed with tropical monstera leaves in muted olive and sage tones. Includes dedicated laptop sleeve and exterior bottle pockets.',
    category: 'Large Carry Bags',
    price: 899,
    imageUrl: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08STU9012?tag=kshoni-21',
    likesCount: 133,
    salesCount: 119,
    isFeatured: true,
    badge: 'Weekend Carry'
  },
  {
    title: 'Kshoni Sacred Lotus Embroidered Canvas Hand Bag',
    description: 'Exquisite threadwork and eco-screenprint featuring blooming sacred pink lotus on unbleached natural canvas. Perfect for mindful temple visits, casual brunches, and festive occasions.',
    category: 'Hand Bags',
    price: 749,
    imageUrl: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08VWX3456?tag=kshoni-21',
    likesCount: 204,
    salesCount: 140,
    isFeatured: false,
    badge: 'Hand Embroidered'
  },
  {
    title: 'Urban Minimalist Pocket Tote Carry Bag',
    description: 'Ultra-clean Scandinavian aesthetic with 3 front organizer slots for phone, sunglasses, and keys. Handcrafted from heavy 14oz brushed cotton canvas with brass hardware.',
    category: 'Carry Bags',
    price: 529,
    imageUrl: 'https://images.unsplash.com/photo-1574634534894-89d7576c8259?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08YZA7890?tag=kshoni-21',
    likesCount: 116,
    salesCount: 81,
    isFeatured: false,
    badge: 'Daily Favorite'
  },
  {
    title: 'Kshoni Compact Pastel Tiffin Lunch Bag',
    description: 'Chic blush and sand two-tone canvas lunch tote with waterproof TPU interior lining. Leak-proof and easily wiped clean with damp cloth, making sustainable dining effortless.',
    category: 'Lunch Bags',
    price: 429,
    imageUrl: 'https://images.unsplash.com/photo-1605518216938-7c31b7b14ad0?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08BCD1234?tag=kshoni-21',
    likesCount: 74,
    salesCount: 58,
    isFeatured: false,
    badge: 'Easy Clean'
  },
  {
    title: 'Kshoni Expedition Heavy Canvas Duffel Tote',
    description: 'Our most rugged tote bag yet, built with 18oz military-grade organic cotton canvas, solid brass rivets, and thick vegetable-tanned harness leather handles. Built for a lifetime of reuse.',
    category: 'Large Carry Bags',
    price: 999,
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
    amazonUrl: 'https://www.amazon.in/dp/B08EFG5678?tag=kshoni-21',
    likesCount: 245,
    salesCount: 172,
    isFeatured: true,
    badge: 'Lifetime Canvas'
  }
];

const seedDatabase = async () => {
  try {
    await connectDB();

    console.log('[Seeder] Checking existing records...');
    let adminUser = await User.findOne({ email: 'admin@kshoni.com' });
    if (!adminUser) {
      console.log('[Seeder] Creating Admin user...');
      const adminPassword = await bcrypt.hash('admin123', 10);
      adminUser = await User.create({
        name: 'Kshoni Admin',
        email: 'admin@kshoni.com',
        password: adminPassword,
        role: 'admin',
        favorites: [],
        wishlist: []
      });
    }

    let demoUser = await User.findOne({ email: 'priya@example.com' });
    if (!demoUser) {
      console.log('[Seeder] Creating Demo user...');
      const userPassword = await bcrypt.hash('user123', 10);
      demoUser = await User.create({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        password: userPassword,
        role: 'user',
        favorites: [],
        wishlist: []
      });
    }

    const count = await Product.countDocuments();
    if (count > 0) {
      console.log(`[Seeder] Database already populated with ${count} products.`);
      return;
    }

    console.log('[Seeder] Populating Kshoni products...');

    // Create Products
    const createdProducts = [];
    for (const prodData of sampleProducts) {
      const prod = await Product.create(prodData);
      createdProducts.push(prod);
    }

    // Attach initial favorites & wishlist to demo user for demonstration
    if (createdProducts.length >= 4 && demoUser) {
      demoUser.favorites = [createdProducts[0]._id, createdProducts[1]._id];
      demoUser.wishlist = [createdProducts[2]._id, createdProducts[3]._id];
      await demoUser.save();
    }

    console.log(`[Seeder] Seeded ${createdProducts.length} Kshoni tote & canvas bags.`);
    console.log(`[Seeder] Admin ready: admin@kshoni.com / admin123`);
    console.log(`[Seeder] Demo User ready: priya@example.com / user123`);
  } catch (err) {
    console.error('[Seeder] Error during seeding:', err);
  }
};

// If run directly via `node utils/seeder.js`
if (require.main === module) {
  seedDatabase().then(() => {
    console.log('[Seeder] Seeding completed.');
    process.exit(0);
  });
}

module.exports = seedDatabase;
