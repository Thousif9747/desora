const entries = [
  ['Chilli Powder','Everyday Spices','Bold colour and a bright, warming kick.',60],
  ['Turmeric Powder','Everyday Spices','Golden colour for everyday cooking.',58],
  ['Coriander Powder','Everyday Spices','Earthy, citrusy aroma.',55],
  ['Garam Masala','Traditional Masalas','A warming blend of aromatic spices.',120],
  ['Chicken Kabab Masala','Chicken Masalas','A fragrant blend for kebabs and marinades.',90],
  ['Fish Fry Masala','Fish Masalas','A punchy blend for pan-fried fish.',95],
]

// Development catalog for the static storefront. Confirm final prices through WhatsApp.
export default entries.map(([name,category_name,description,base_price]) => {
  const slug = (name === 'Chicken Kabab Masala' ? 'chicken-kabab-powder' : name === 'Fish Fry Masala' ? 'fish-fry-masala-powder' : name.toLowerCase().replaceAll(' ','-'))
  return {
    id:slug, slug, name, category_name, description, base_price, stock:0,
    is_active:true, is_available:true, is_featured:true,
    variants:[[100,1],[250,2.25],[500,4.25],[1000,8]].map(([grams,multiplier]) => ({
      id:slug + '-' + grams, name:grams === 1000 ? '1 kg' : grams + ' g',
      price:Number((base_price * multiplier).toFixed(2)), stock:30, is_active:true,
    })),
  }
})
