import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight } from 'lucide-react'

const tones = {
  'chilli-powder':['#f7e1d7','#a33b26'],
  'turmeric-powder':['#f9edc6','#a97613'],
  'coriander-powder':['#e9edd9','#647b38'],
  'garam-masala':['#eee0d4','#8d5130'],
  'chicken-kabab-powder':['#f9e2cc','#b55925'],
  'fish-fry-masala-powder':['#dfeeea','#347b83'],
}

export default function FlavourShelf({ products, renderCard }) {
  const track = useRef(null)
  const reduced = useReducedMotion()
  function browse(direction) {
    track.current?.scrollBy({ left:direction * track.current.clientWidth * .8, behavior:reduced ? 'instant' : 'smooth' })
  }
  return <section className="flavour-shelf" aria-labelledby="flavour-shelf-heading">
    <div className="shelf-intro"><p className="home-eyebrow">YOUR NEXT KITCHEN FAVOURITE</p><h2 id="flavour-shelf-heading">Bring home<br /><em>the flavour.</em></h2><p>A shelf of possibilities. Pick the spice that starts your next meal.</p><Link to="/shop">Explore all spices <ArrowRight size={17} /></Link><div className="shelf-controls"><button aria-label="Previous products" onClick={() => browse(-1)}><ArrowLeft size={20} /></button><button aria-label="Next products" onClick={() => browse(1)}><ArrowRight size={20} /></button></div></div>
    <div className="shelf-track" ref={track} tabIndex="0" role="region" aria-label="Browse spice products">
      {products.map((product,index) => {
        const [wash,tone] = tones[product.slug] || ['#f3e8d2','#61723e']
        return <motion.div key={product.slug} className="shelf-item" style={{'--shelf-wash':wash,'--shelf-tone':tone}}
          initial={reduced ? false : {opacity:0,y:22}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.15}} transition={{duration:.45,delay:index*.055}}>
          {renderCard(product)}
        </motion.div>
      })}
    </div>
  </section>
}
