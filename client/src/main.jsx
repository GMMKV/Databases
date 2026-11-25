import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import './index.css';

import { AuthProvider } from './AuthContext';
import NavBar from './components/NavBar';

import Home from './pages/Home';
import Search from './pages/Search';
import SignIn from './pages/SignIn';
import SignUp from './pages/SignUp';
import Listing from './pages/Listing';
import NewListing from './pages/NewListing';
import NewItem from './pages/NewItem';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Cash from './pages/Cash';
import Orders from './pages/Orders';
import Order from './pages/Order';
import Profile from './pages/Profile';
import EditProfile from './pages/EditProfile';
import Events from './pages/Events';
import Event from './pages/Event';
import EventForm from './pages/EventForm';

function NotFound() {
  return (
    <main className="wrap page">
      <h1>Page not found</h1>
      <Link className="btn" to="/">Back to BitMarket</Link>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <NavBar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<Search />} />
        <Route path="/signin" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />

        <Route path="/listings/new" element={<NewListing />} />
        <Route path="/listings/:id" element={<Listing />} />
        <Route path="/items/new" element={<NewItem />} />

        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/cash" element={<Cash />} />

        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<Order />} />

        <Route path="/users/:id" element={<Profile />} />
        <Route path="/profile/edit" element={<EditProfile />} />

        <Route path="/events" element={<Events />} />
        <Route path="/events/new" element={<EventForm />} />
        <Route path="/events/:id" element={<Event />} />
        <Route path="/events/:id/edit" element={<EventForm />} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
);
