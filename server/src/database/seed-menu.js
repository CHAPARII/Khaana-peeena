import db from './db.js';

const starterMenu = [
  ['Khaana House Espresso', 'Coffee', 'A short, caramel-toned double shot with a dark chocolate finish.', 165, 1],
  ['Brown Sugar Latte', 'Coffee', 'Espresso, warm milk and a restrained ribbon of brown sugar.', 245, 1],
  ['Cardamom Cold Brew', 'Coffee', 'Slow-steeped coffee softened with cardamom and orange peel.', 285, 1],
  ['Café Mocha', 'Coffee', 'Espresso, cocoa and silky milk; not too sweet.', 270, 0],
  ['Filter Kaapi', 'Coffee', 'South Indian filter coffee with frothed milk.', 180, 0],
  ['Saffron Masala Chai', 'Tea', 'Fragrant Assam, saffron and fresh ginger.', 145, 1],
  ['Hibiscus Iced Tea', 'Tea', 'Tart hibiscus, lemon and a touch of raw sugar.', 190, 0],
  ['Kashmiri Kahwa', 'Tea', 'Green tea with saffron, almond and gentle spice.', 210, 0],
  ['Butter Croissant', 'Bakery', 'Baked fresh each morning; shatteringly crisp outside.', 155, 1],
  ['Cinnamon Morning Bun', 'Bakery', 'Laminated dough, cinnamon sugar and citrus zest.', 175, 0],
  ['Chocolate Sea Salt Cookie', 'Bakery', 'Dark chocolate chunks and a delicate sea salt finish.', 125, 0],
  ['Lemon Olive Oil Cake', 'Bakery', 'Tender loaf cake with a clean, sunny lemon glaze.', 160, 0],
  ['Truffle Mushroom Toast', 'Snacks', 'Sourdough, roasted mushrooms, herbs and aged cheese.', 325, 1],
  ['Paneer Pesto Sandwich', 'Snacks', 'Griddled paneer, basil pesto and house pickles.', 295, 0],
  ['Masala Fries', 'Snacks', 'Crisp potato fries with chaat masala and aioli.', 210, 0],
  ['Avocado Sev Toast', 'Snacks', 'Avocado, lime, chilli and fine sev on sourdough.', 305, 0],
  ['Tandoori Chicken Focaccia', 'Snacks', 'Charred chicken, mint yoghurt and crunchy slaw.', 345, 0],
  ['Iced Vanilla Latte', 'Coffee', 'Double espresso, cold milk and vanilla over ice.', 255, 0],
  ['Peach Iced Tea', 'Tea', 'Chilled black tea with peach and a squeeze of lemon.', 185, 0],
  ['Chilli Cheese Toast', 'Snacks', 'Toasted sourdough with melted cheese and green chilli.', 235, 0]
];

export function initializeMenu() {
  db.transaction(() => {
    // Version 1 records that the starter menu has been considered for this database.
    if (db.pragma('user_version', { simple: true }) >= 1) return;

    if (!db.prepare('SELECT 1 FROM menu_items LIMIT 1').get()) {
      const insert = db.prepare(
        'INSERT INTO menu_items (name, category, description, price, featured) VALUES (?, ?, ?, ?, ?)'
      );
      for (const item of starterMenu) insert.run(...item);
    }

    db.pragma('user_version = 1');
  }).immediate();
}
