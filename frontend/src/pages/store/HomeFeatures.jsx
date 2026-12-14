import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChefHat, ClipboardList, MessageCircle, Package, Store } from 'lucide-react'

const meals = [
  { label:'Everyday cooking', title:'A little spice. A lot of possibility.', description:'Build the base for dals, vegetables and comforting curries.', category:'Everyday Spices', names:['Turmeric Powder','Chilli Powder','Coriander Powder'], recipe:'Turmeric rice', method:'Temper cumin in oil, add rinsed rice and turmeric, then cook with water and salt. Finish with lemon and coriander.' },
  { label:'Rich curries', title:'Make room for deeper flavour.', description:'Bring warm, aromatic notes to chickpeas, gravies and slow-cooked favourites.', category:'Traditional Masalas', names:['Garam Masala'], recipe:'Masala chickpeas', method:'Soften onion and garlic, add tomatoes and cooked chickpeas, and simmer. Stir in garam masala towards the end and serve with rice.' },
  { label:'Chicken night', title:'Your next marinade starts here.', description:'Find the masala for kebabs, grills and family favourites.', category:'Chicken Masalas', names:['Chicken Kabab Powder'], recipe:'Chicken marinade', method:'Mix chicken kabab powder with yogurt, lemon and a little oil. Coat chicken, refrigerate to marinate, and cook thoroughly before serving.' },
  { label:'Fish fry', title:'Bring a coastal favourite home.', description:'Give your pan-fried fish a fragrant masala coating.', category:'Fish Masalas', names:['Fish Fry Masala Powder'], recipe:'Pan-fried masala fish', method:'Coat fish with fish fry masala, lemon and a little oil. Pan-fry until cooked through, then serve with lime and onion.' },
]

export default function HomeFeatures({ catalog, renderPack }) {
  const [selected, setSelected] = useState(0)
  const meal = meals[selected]
  return <>
    <section className="store-section meal-finder" aria-labelledby="meal-finder-title">
      <div className="store-row"><div><p className="home-eyebrow">FROM YOUR KITCHEN</p><h2 id="meal-finder-title">What’s cooking today?</h2></div><ChefHat size={36} aria-hidden="true" /></div>
      <div className="meal-tabs" role="group" aria-label="Choose what you are cooking">
        {meals.map((item,index) => <button key={item.label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.label}</button>)}
      </div>
      <div className="meal-panel">
        <div className="meal-copy"><h3>{meal.title}</h3><p>{meal.description}</p><Link className="store-button" to={'/shop?category=' + encodeURIComponent(meal.category)}>Find my spices <ArrowRight size={16} /></Link></div>
        <div className="meal-products">{meal.names.map(name => {
          const product = catalog.find(item => item.name === name)
          const slug = name.toLowerCase().replaceAll(' ','-')
          return <Link key={name} to={'/shop/' + slug}>{renderPack(product || { name, slug })}<strong>{name}</strong></Link>
        })}</div>
      </div>
      <details className="meal-recipe"><summary><ChefHat size={18} /> Try it in the kitchen · {meal.recipe}</summary><p>{meal.method}</p><Link to="/recipes">Explore more recipes <ArrowRight size={14} /></Link></details>
    </section>

    <section className="business-section" aria-labelledby="business-title"><div className="store-section">
      <div className="business-heading"><div><p className="home-eyebrow">FOR YOUR BUSINESS</p><h2 id="business-title">Stock your shelves.<br />Spice up your menu.</h2><p>Explore a wholesale account built around the way you buy.</p></div><Link className="store-button" to="/wholesale">Apply for a wholesale account <ArrowRight size={16} /></Link></div>
      <div className="business-grid">
        {[{icon:Store,title:'Grocery stores',text:'Choose everyday spice powders and masalas for your shelves.'},{icon:ChefHat,title:'Restaurants & kitchens',text:'Find pack sizes for your menu and regular kitchen requirements.'},{icon:Package,title:'Distributors & bulk buyers',text:'Share your product and quantity requirements for a quotation.'}].map(({icon:Icon,title,text}) => <article key={title}><Icon size={28} /><h3>{title}</h3><p>{text}</p></article>)}
      </div>
      <div className="partner-steps">
        <div><ClipboardList size={23} /><strong>Send your application</strong><p>Provide your business details and proof.</p></div>
        <div><Store size={23} /><strong>Get reviewed</strong><p>Check the application status in your account.</p></div>
        <div><Package size={23} /><strong>Start ordering</strong><p>Approved partners can view wholesale prices and build bulk orders.</p></div>
      </div>
      <div className="business-links"><Link to="/wholesale/dashboard">Already a partner? Open your account <ArrowRight size={16} /></Link><Link to="/wholesale/dashboard">Request a bulk quotation <ArrowRight size={16} /></Link></div>
    </div></section>

    <section className="store-section home-help">
      <div><p className="home-eyebrow">A LITTLE HELP</p><h2>Good food starts<br />with a simple choice.</h2><p>Choose a spice, select your pack and order your way.</p><Link className="store-button outline" to="/cart"><MessageCircle size={18} /> Order through WhatsApp</Link></div>
      <div className="home-faq">
        {[
          ['Can I order through WhatsApp?', 'Yes. Add your products and pack sizes to the cart, choose Order on WhatsApp, and review the message with your delivery details before sending it.'],
          ['How do I get wholesale prices?', 'Create an account and submit your retail partner application. Once approved, sign in to see the published wholesale prices and minimum quantities.'],
          ['Which pack sizes can I choose?', 'Open a product to see its currently available pack sizes, price and stock. Choose the pack that fits your kitchen or business.'],
          ['Do you deliver to my area?', 'Enter your PIN code at checkout to check delivery availability and charges. For a WhatsApp enquiry, include your address and PIN so the team can confirm delivery.'],
        ].map(([question,answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </div>
    </section>
  </>
}
