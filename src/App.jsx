import React, { useState, useEffect } from 'react';
import './App.css';

function App() {
  // Telegram WebApp initialization
  const [tg, setTg] = useState(null);
  const [user, setUser] = useState(null);
  const [cart, setCart] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  
  // Admin state
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminView, setAdminView] = useState(false);
  const [newProduct, setNewProduct] = useState({
    name: '',
    price: '',
    description: '',
    image: '',
    category: ''
  });

  // Initialize Telegram WebApp
  useEffect(() => {
    // Load Telegram SDK
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js';
    script.async = true;
    script.onload = () => {
      const webApp = window.Telegram.WebApp;
      webApp.ready();
      webApp.expand();
      setTg(webApp);
      
      // Set user data
      if (webApp.initDataUnsafe?.user) {
        const userData = webApp.initDataUnsafe.user;
        setUser(userData);
        
        // Check if user is admin (you can set admin IDs in env)
        const adminIds = [123456789, 987654321]; // Add your Telegram IDs
        setIsAdmin(adminIds.includes(userData.id));
        
        // Load user data from localStorage
        loadUserData(userData.id);
      }
      
      // Load products
      loadProducts();
    };
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  // Load products from localStorage or API
  const loadProducts = () => {
    const savedProducts = JSON.parse(localStorage.getItem('telegram_products') || '[]');
    if (savedProducts.length > 0) {
      setProducts(savedProducts);
    } else {
      // Default products
      const defaultProducts = [
        {
          id: '1',
          name: 'Wireless Headphones',
          description: 'Noise cancelling, 30hr battery',
          price: 2999,
          starsPrice: 300,
          image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
          category: 'electronics',
          stock: 10
        },
        {
          id: '2',
          name: 'Smart Watch',
          description: 'Fitness tracker, heart rate monitor',
          price: 5999,
          starsPrice: 600,
          image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w-400',
          category: 'electronics',
          stock: 5
        },
        {
          id: '3',
          name: 'Coffee Beans',
          description: 'Premium Arabica, 500g pack',
          price: 899,
          starsPrice: 90,
          image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400',
          category: 'food',
          stock: 50
        }
      ];
      setProducts(defaultProducts);
      localStorage.setItem('telegram_products', JSON.stringify(defaultProducts));
    }
  };

  // Load user data
  const loadUserData = (userId) => {
    const userCart = JSON.parse(localStorage.getItem(`cart_${userId}`) || '[]');
    const userOrders = JSON.parse(localStorage.getItem(`orders_${userId}`) || '[]');
    setCart(userCart);
    setOrders(userOrders);
  };

  // Add to cart
  const addToCart = (product) => {
    const existingItem = cart.find(item => item.id === product.id);
    let newCart;
    
    if (existingItem) {
      newCart = cart.map(item =>
        item.id === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item
      );
    } else {
      newCart = [...cart, { ...product, quantity: 1 }];
    }
    
    setCart(newCart);
    if (user?.id) {
      localStorage.setItem(`cart_${user.id}`, JSON.stringify(newCart));
    }
    
    // Haptic feedback
    if (tg?.HapticFeedback) {
      tg.HapticFeedback.impactOccurred('light');
    }
    
    tg?.showAlert(`${product.name} added to cart!`);
  };

  // Remove from cart
  const removeFromCart = (productId) => {
    const newCart = cart.filter(item => item.id !== productId);
    setCart(newCart);
    if (user?.id) {
      localStorage.setItem(`cart_${user.id}`, JSON.stringify(newCart));
    }
  };

  // Update quantity
  const updateQuantity = (productId, quantity) => {
    if (quantity < 1) {
      removeFromCart(productId);
      return;
    }
    
    const newCart = cart.map(item =>
      item.id === productId ? { ...item, quantity } : item
    );
    
    setCart(newCart);
    if (user?.id) {
      localStorage.setItem(`cart_${user.id}`, JSON.stringify(newCart));
    }
  };

  // Calculate total
  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // Google Pay Integration
  const initializeGooglePay = () => {
    if (!window.google || !window.google.payments) {
      // Load Google Pay SDK
      const script = document.createElement('script');
      script.src = 'https://pay.google.com/gp/p/js/pay.js';
      script.async = true;
      script.onload = () => processGooglePay();
      document.head.appendChild(script);
    } else {
      processGooglePay();
    }
  };

  const processGooglePay = () => {
    const paymentsClient = new google.payments.api.PaymentsClient({
      environment: 'TEST' // Change to 'PRODUCTION' for live
    });

    const baseRequest = {
      apiVersion: 2,
      apiVersionMinor: 0
    };

    const allowedCardNetworks = ['VISA', 'MASTERCARD'];
    const allowedCardAuthMethods = ['PAN_ONLY', 'CRYPTOGRAM_3DS'];

    const baseCardPaymentMethod = {
      type: 'CARD',
      parameters: {
        allowedAuthMethods: allowedCardAuthMethods,
        allowedCardNetworks: allowedCardNetworks
      }
    };

    const cardPaymentMethod = Object.assign(
      { tokenizationSpecification: getGooglePayTokenizationSpecification() },
      baseCardPaymentMethod
    );

    const transactionInfo = {
      totalPriceStatus: 'FINAL',
      totalPrice: (cartTotal / 100).toFixed(2), // Convert paise to rupees
      currencyCode: 'INR',
      countryCode: 'IN'
    };

    const paymentDataRequest = Object.assign({}, baseRequest, {
      allowedPaymentMethods: [cardPaymentMethod],
      transactionInfo: transactionInfo,
      merchantInfo: {
        merchantName: 'Telegram Store'
      }
    });

    paymentsClient.loadPaymentData(paymentDataRequest)
      .then(paymentData => {
        // Process payment
        console.log('Payment successful:', paymentData);
        createOrder('google_pay', paymentData);
      })
      .catch(err => {
        console.error('Payment failed:', err);
        tg?.showAlert('Payment failed: ' + err.message);
      });
  };

  const getGooglePayTokenizationSpecification = () => {
    return {
      type: 'PAYMENT_GATEWAY',
      parameters: {
        gateway: 'example', // Replace with your gateway
        gatewayMerchantId: 'your-merchant-id'
      }
    };
  };

  // Create order
  const createOrder = (paymentMethod, paymentData = null) => {
    const order = {
      id: 'ORD_' + Date.now(),
      userId: user?.id,
      items: cart,
      total: cartTotal,
      paymentMethod,
      paymentData,
      status: 'pending',
      date: new Date().toISOString(),
      shippingAddress: getShippingAddress()
    };

    const newOrders = [...orders, order];
    setOrders(newOrders);
    
    if (user?.id) {
      localStorage.setItem(`orders_${user.id}`, JSON.stringify(newOrders));
    }

    // Clear cart
    setCart([]);
    localStorage.setItem(`cart_${user.id}`, JSON.stringify([]));

    // Send data to bot
    if (tg?.sendData) {
      tg.sendData(JSON.stringify({
        type: 'new_order',
        orderId: order.id,
        amount: order.total,
        user: user?.username
      }));
    }

    tg?.showAlert('Order placed successfully! Order ID: ' + order.id);
  };

  const getShippingAddress = () => {
    // In real app, get from user input
    return {
      name: `${user?.first_name} ${user?.last_name || ''}`,
      street: '123 Main St',
      city: 'Mumbai',
      pincode: '400001',
      phone: '+911234567890'
    };
  };

  // Admin functions
  const addProduct = () => {
    if (!newProduct.name || !newProduct.price) {
      tg?.showAlert('Please fill name and price');
      return;
    }

    const product = {
      id: Date.now().toString(),
      name: newProduct.name,
      description: newProduct.description,
      price: parseInt(newProduct.price),
      starsPrice: Math.ceil(parseInt(newProduct.price) / 10),
      image: newProduct.image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
      category: newProduct.category || 'general',
      stock: 10
    };

    const updatedProducts = [...products, product];
    setProducts(updatedProducts);
    localStorage.setItem('telegram_products', JSON.stringify(updatedProducts));
    
    setNewProduct({ name: '', price: '', description: '', image: '', category: '' });
    tg?.showAlert('Product added successfully!');
  };

  const deleteProduct = (productId) => {
    if (tg?.showConfirm) {
      tg.showConfirm('Delete this product?', (confirmed) => {
        if (confirmed) {
          const updatedProducts = products.filter(p => p.id !== productId);
          setProducts(updatedProducts);
          localStorage.setItem('telegram_products', JSON.stringify(updatedProducts));
          tg.showAlert('Product deleted!');
        }
      });
    } else {
      const updatedProducts = products.filter(p => p.id !== productId);
      setProducts(updatedProducts);
      localStorage.setItem('telegram_products', JSON.stringify(updatedProducts));
      alert('Product deleted!');
    }
  };

  // Render UI
  if (!tg) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <p>Loading Telegram Mini App...</p>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <h1 className="logo">🛍️ Telegram Store</h1>
        <div className="user-info">
          {user ? (
            <>
              <span>Welcome, {user.first_name}</span>
              {isAdmin && (
                <button 
                  className="admin-btn"
                  onClick={() => setAdminView(!adminView)}
                >
                  {adminView ? '👨‍💼 User View' : '👑 Admin View'}
                </button>
              )}
            </>
          ) : (
            <span>Loading user...</span>
          )}
        </div>
      </header>

      {/* Admin Panel */}
      {adminView && isAdmin && (
        <div className="admin-panel">
          <h2>👑 Admin Panel</h2>
          
          {/* Add Product Form */}
          <div className="add-product-form">
            <h3>Add New Product</h3>
            <input
              type="text"
              placeholder="Product Name"
              value={newProduct.name}
              onChange={(e) => setNewProduct({...newProduct, name: e.target.value})}
            />
            <input
              type="number"
              placeholder="Price (in paise)"
              value={newProduct.price}
              onChange={(e) => setNewProduct({...newProduct, price: e.target.value})}
            />
            <textarea
              placeholder="Description"
              value={newProduct.description}
              onChange={(e) => setNewProduct({...newProduct, description: e.target.value})}
            />
            <input
              type="text"
              placeholder="Image URL"
              value={newProduct.image}
              onChange={(e) => setNewProduct({...newProduct, image: e.target.value})}
            />
            <input
              type="text"
              placeholder="Category"
              value={newProduct.category}
              onChange={(e) => setNewProduct({...newProduct, category: e.target.value})}
            />
            <button className="btn-primary" onClick={addProduct}>
              Add Product
            </button>
          </div>

          {/* Products List for Admin */}
          <div className="admin-products">
            <h3>Manage Products ({products.length})</h3>
            {products.map(product => (
              <div key={product.id} className="admin-product-item">
                <img src={product.image} alt={product.name} width="50" />
                <div>
                  <strong>{product.name}</strong>
                  <p>₹{(product.price/100).toFixed(2)}</p>
                </div>
                <button 
                  className="btn-danger"
                  onClick={() => deleteProduct(product.id)}
                >
                  Delete
                </button>
              </div>
            ))}
          </div>

          {/* Orders Management */}
          <div className="admin-orders">
            <h3>Recent Orders</h3>
            {orders.length === 0 ? (
              <p>No orders yet</p>
            ) : (
              orders.map(order => (
                <div key={order.id} className="order-item">
                  <div>
                    <strong>Order #{order.id.slice(-6)}</strong>
                    <p>Amount: ₹{(order.total/100).toFixed(2)}</p>
                    <p>Status: {order.status}</p>
                  </div>
                  <button 
                    className="btn-secondary"
                    onClick={() => {
                      // Update order status
                      const updatedOrders = orders.map(o =>
                        o.id === order.id
                          ? { ...o, status: 'shipped' }
                          : o
                      );
                      setOrders(updatedOrders);
                      localStorage.setItem(`orders_${user.id}`, JSON.stringify(updatedOrders));
                    }}
                  >
                    Mark Shipped
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* User View */}
      {!adminView && (
        <>
          {/* Cart Summary */}
          {cartCount > 0 && (
            <div className="cart-summary">
              <span>🛒 Cart: {cartCount} items (₹{(cartTotal/100).toFixed(2)})</span>
              <button 
                className="btn-primary"
                onClick={() => document.getElementById('cart-section').scrollIntoView()}
              >
                View Cart
              </button>
            </div>
          )}

          {/* Products Grid */}
          <div className="products-grid">
            <h2>Featured Products</h2>
            <div className="products">
              {products.map(product => (
                <div key={product.id} className="product-card">
                  <img src={product.image} alt={product.name} />
                  <div className="product-info">
                    <h3>{product.name}</h3>
                    <p className="description">{product.description}</p>
                    <div className="price-section">
                      <span className="price">₹{(product.price/100).toFixed(2)}</span>
                      {product.starsPrice && (
                        <span className="stars">⭐ {product.starsPrice} Stars</span>
                      )}
                    </div>
                    <button 
                      className="btn-primary"
                      onClick={() => addToCart(product)}
                      disabled={product.stock === 0}
                    >
                      {product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Cart Section */}
          <div id="cart-section" className="cart-section">
            <h2>Your Cart ({cartCount} items)</h2>
            {cart.length === 0 ? (
              <p className="empty-cart">Your cart is empty</p>
            ) : (
              <>
                {cart.map(item => (
                  <div key={item.id} className="cart-item">
                    <img src={item.image} alt={item.name} width="60" />
                    <div className="cart-item-info">
                      <h4>{item.name}</h4>
                      <p>₹{((item.price * item.quantity)/100).toFixed(2)}</p>
                    </div>
                    <div className="quantity-controls">
                      <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                        -
                      </button>
                      <span>{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                        +
                      </button>
                    </div>
                    <button 
                      className="btn-danger"
                      onClick={() => removeFromCart(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                
                <div className="cart-total">
                  <strong>Total: ₹{(cartTotal/100).toFixed(2)}</strong>
                </div>

                {/* Payment Options */}
                <div className="payment-options">
                  <h3>Select Payment Method</h3>
                  
                  <button 
                    className="payment-btn google-pay"
                    onClick={initializeGooglePay}
                  >
                    <img 
                      src="https://upload.wikimedia.org/wikipedia/commons/thumb/2/2a/Google_Pay_Logo.svg/1200px-Google_Pay_Logo.svg.png" 
                      alt="Google Pay"
                      height="24"
                    />
                    Pay with Google Pay
                  </button>
                  
                  <button 
                    className="payment-btn telegram-stars"
                    onClick={() => {
                      if (tg?.openInvoice) {
                        tg.openInvoice(
                          `https://your-api.com/create-invoice?amount=${cartTotal}`,
                          (status) => {
                            if (status === 'paid') {
                              createOrder('telegram_stars');
                            }
                          }
                        );
                      } else {
                        tg?.showAlert('Telegram Stars not available');
                      }
                    }}
                  >
                    ⭐ Pay with Telegram Stars ({Math.ceil(cartTotal/10)} Stars)
                  </button>
                  
                  <button 
                    className="payment-btn card"
                    onClick={() => createOrder('card')}
                  >
                    💳 Credit/Debit Card
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Orders History */}
          <div className="orders-history">
            <h2>Your Orders</h2>
            {orders.length === 0 ? (
              <p>No orders yet</p>
            ) : (
              orders.map(order => (
                <div key={order.id} className="order-card">
                  <div className="order-header">
                    <strong>Order #{order.id.slice(-6)}</strong>
                    <span className={`status ${order.status}`}>
                      {order.status}
                    </span>
                  </div>
                  <p>Date: {new Date(order.date).toLocaleDateString()}</p>
                  <p>Amount: ₹{(order.total/100).toFixed(2)}</p>
                  <p>Payment: {order.paymentMethod}</p>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* User Profile */}
      {user && (
        <div className="user-profile">
          <h2>👤 Your Profile</h2>
          <div className="profile-info">
            <p><strong>Name:</strong> {user.first_name} {user.last_name || ''}</p>
            {user.username && <p><strong>Username:</strong> @{user.username}</p>}
            <p><strong>User ID:</strong> {user.id}</p>
            {user.is_premium && <p className="premium">🌟 Telegram Premium User</p>}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;