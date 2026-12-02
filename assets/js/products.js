/**
 * Aura Wear - Official Milestone & Order Data
 * Brand: Aura — Wear Your Energy (@officialaura_wear)
 * Founders: Aarchi Gandhi & Jesal Mistry
 * WhatsApp: 9265380619
 */

// Official First Order - Clean Cropped Fashion Artwork
const officialFirstOrder = {
  orderId: 'AURA-ORD-001',
  milestoneTitle: 'One Order. One Vision. The Beginning of Something Big.',
  badge: '✦ AURA MILESTONE • DELIVERED & LOVED',
  deliveryDate: '25 October',
  clientBrand: 'Furdurre Green',
  productName: 'Custom Designed Polo — "भैरव अंश" Sacred Edition',
  tagline: 'More than just a T-shirt • Designed with Purpose',
  image: 'assets/images/orders/first-order-polo.jpg',
  brandStory: 'At AURA — WEAR YOUR ENERGY, we believe fashion isn\'t just about what you wear; it\'s about the energy, attitude, and identity you carry.',
  highlights: [
    {
      title: 'Premium Quality Fabric',
      desc: 'Breathable, structured pique cotton collar for long-lasting luxury drape.'
    },
    {
      title: 'Clean & Precise Detailing',
      desc: 'High-definition micro-print chest insignia & custom Furdurre Green corporate emblem.'
    },
    {
      title: 'Bold Custom Sacred Artwork',
      desc: 'Majestic winged owl insignia with sacred Sanskrit typography "भैरव अंश".'
    },
    {
      title: 'Signature Luxury Gift Box',
      desc: 'Signature Aura gold-embossed matte black box with personalized thank-you note.'
    }
  ]
};

// User-managed manual catalog
function getStoredProducts() {
  const localData = localStorage.getItem('aura_user_products');
  if (localData) {
    try {
      return JSON.parse(localData);
    } catch(e) {
      return [];
    }
  }
  return [];
}

function saveUserProducts(products) {
  localStorage.setItem('aura_user_products', JSON.stringify(products));
}

let productsData = getStoredProducts();

// Lookbook items
const lookbookData = [
  {
    title: 'Custom Polo • भैरव अंश',
    subtitle: 'First Official Delivered Order',
    image: 'assets/images/orders/first-order-polo.jpg',
    handle: '@officialaura_wear'
  },
  {
    title: 'Aura Founder Edition',
    subtitle: 'Curated by Aarchi & Jesal',
    image: 'assets/images/founders/aarchi-gandhi.jpg',
    handle: '@officialaura_wear'
  },
  {
    title: 'Executive Royal Suit',
    subtitle: 'Tailored for Jesal Mistry',
    image: 'assets/images/founders/jesal-mistry.jpg',
    handle: '@officialaura_wear'
  },
  {
    title: 'Bespoke Atelier',
    subtitle: 'Your vision. Our design. Your identity.',
    image: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80',
    handle: '@officialaura_wear'
  }
];
