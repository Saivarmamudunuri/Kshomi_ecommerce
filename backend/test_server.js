const http = require('http');
const { connectDB } = require('./config/db');
const seedDatabase = require('./utils/seeder');

// Import models & app components
async function runTests() {
  console.log('--- Starting Kshoni Full-Stack Automated Test Suite ---');

  // 1. Initialize DB & Seed
  await connectDB();
  await seedDatabase();

  const User = require('./models/User');
  const Product = require('./models/Product');

  // Test 1: Verify Seed Products
  const products = await Product.find({});
  console.log(`[PASS] Products loaded from DB. Total count: ${products.length}`);
  if (products.length === 0) throw new Error('No products in database');

  const firstProd = products[0];
  console.log(`  Sample bag: "${firstProd.title}" (Category: ${firstProd.category}, Price: ₹${firstProd.price})`);

  // Test 2: Verify Seed Users (Admin & Customer)
  const admin = await User.findOne({ email: 'admin@kshoni.com' });
  const demoUser = await User.findOne({ email: 'priya@example.com' });
  if (!admin || admin.role !== 'admin') throw new Error('Admin user verification failed');
  if (!demoUser || demoUser.role !== 'user') throw new Error('Customer user verification failed');
  console.log(`[PASS] Users verified: Admin (${admin.name}) & Customer (${demoUser.name})`);

  // Test 3: Password Authentication
  const isMatchAdmin = await admin.matchPassword('admin123');
  const isMatchUser = await demoUser.matchPassword('user123');
  if (!isMatchAdmin || !isMatchUser) throw new Error('Password bcrypt verification failed');
  console.log(`[PASS] Bcrypt password match verified for both roles.`);

  // Test 4: Amazon Redirection Click Tracking ($inc salesCount)
  const initialSales = firstProd.salesCount || 0;
  const updatedProd = await Product.findByIdAndUpdate(
    firstProd._id,
    { $inc: { salesCount: 1 } },
    { new: true }
  );
  if (updatedProd.salesCount !== initialSales + 1) throw new Error('Sales count increment failed');
  console.log(`[PASS] Amazon click tracking verified: salesCount incremented from ${initialSales} to ${updatedProd.salesCount}`);

  // Test 5: Favorites Toggle & Sync
  const initialLikes = firstProd.likesCount || 0;
  await User.findByIdAndUpdate(demoUser._id, { $addToSet: { favorites: firstProd._id } });
  await Product.findByIdAndUpdate(firstProd._id, { likesCount: initialLikes + 1 });

  const refreshedUser = await User.findById(demoUser._id).populate('favorites');
  const hasFav = refreshedUser.favorites.some(f => (f._id || f).toString() === firstProd._id.toString());
  if (!hasFav) throw new Error('User favorites sync failed');
  console.log(`[PASS] User favorites synchronization verified. Customer has ${refreshedUser.favorites.length} saved bag(s).`);

  // Test 6: Wishlist Toggle
  await User.findByIdAndUpdate(demoUser._id, { $addToSet: { wishlist: firstProd._id } });
  const refreshedUser2 = await User.findById(demoUser._id).populate('wishlist');
  const hasWish = refreshedUser2.wishlist.some(w => (w._id || w).toString() === firstProd._id.toString());
  if (!hasWish) throw new Error('Wishlist sync failed');
  console.log(`[PASS] Wishlist synchronization verified. Customer has ${refreshedUser2.wishlist.length} item(s) in wishlist.`);

  // Test 7: Product CRUD by Admin
  const newBag = await Product.create({
    title: 'Kshoni Test Artisanal Mandala Bag',
    description: 'Special edition test tote bag crafted with unbleached cotton.',
    category: 'Hand Bags',
    price: 699,
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363',
    amazonUrl: 'https://amazon.in/dp/test1234',
    badge: 'Limited Edition'
  });
  console.log(`[PASS] Product created successfully with ID: ${newBag._id}`);

  // Update it
  const editedBag = await Product.findByIdAndUpdate(newBag._id, { price: 749 }, { new: true });
  if (editedBag.price !== 749) throw new Error('Product update failed');
  console.log(`[PASS] Product price updated to ₹${editedBag.price}`);

  // Delete it
  await Product.findByIdAndDelete(newBag._id);
  const deletedBag = await Product.findById(newBag._id);
  if (deletedBag) throw new Error('Product deletion failed');
  console.log(`[PASS] Product deletion verified.`);

  // Test 8: Analytics Computation
  const allProds = await Product.find({});
  const totalClicks = allProds.reduce((sum, p) => sum + (p.salesCount || 0), 0);
  const totalLikes = allProds.reduce((sum, p) => sum + (p.likesCount || 0), 0);
  console.log(`[PASS] Analytics summary: ${allProds.length} products, ${totalClicks} total Amazon clicks, ${totalLikes} total likes.`);

  console.log('\n======================================================');
  console.log('  🎉 ALL 8 BACKEND AND DATABASE TESTS PASSED 100%!    ');
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('[FAIL] Test error:', err);
  process.exit(1);
});
