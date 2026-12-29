"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiAward,
  FiChevronDown,
  FiChevronRight,
  FiCreditCard,
  FiFileText,
  FiHome,
  FiImage,
  FiLayers,
  FiLogOut,
  FiMapPin,
  FiMenu,
  FiPhoneCall,
  FiSearch,
  FiShoppingBag,
  FiTruck,
  FiUser,
  FiX
} from "react-icons/fi";
import { FaLeaf } from "react-icons/fa";
import AnnouncementBar from "./AnnouncementBar";
import BusinessLogo from "./BusinessLogo";
import FloatingCart from "./FloatingCart";
import { business } from "../../lib/business.mjs";
import SiteFooter from "./SiteFooter";
import { useCategories } from "../hooks/useCategories";
import { useCart } from "../context/CartContext";
import { useCustomer } from "../context/CustomerContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { buildCategoryTree } from "../../lib/category-tree.mjs";
import { INDIAN_STATES, getStateFromPincode } from "../../lib/indian-regions.mjs";

const StoreSearchContext = createContext(null);
export function useStoreSearch() { return useContext(StoreSearchContext); }

function CategoryFlyoutItem({ category, depth = 1, onNavigate }) {
  const hasChildren = Array.isArray(category.children) && category.children.length > 0;
  return (
    <li className={`nav-flyout-item ${hasChildren ? 'has-children' : ''}`} role="none">
      <Link
        href={`/category/${category.slug}`}
        className="nav-flyout-link"
        role="menuitem"
        onClick={onNavigate}
      >
        <span className="nav-flyout-label">{category.name}</span>
        {hasChildren && <FiChevronRight className="nav-flyout-arrow" aria-hidden="true" />}
      </Link>
      {hasChildren && (
        <ul
          className={`nav-flyout-menu level-${depth + 1}`}
          role="menu"
          aria-label={`${category.name} subcategories`}
          style={{ zIndex: 1000 + depth * 10 }}
        >
          {category.children.map(child => (
            <CategoryFlyoutItem
              key={child.id}
              category={child}
              depth={depth + 1}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function StoreShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const allCategories = useCategories();
  const categories = allCategories.filter(category => category.isVisible !== false);
  const navCategories = categories.filter(category => category.isVisibleInNav !== false);
  const navCategoryTree = useMemo(() => buildCategoryTree(navCategories), [navCategories]);
  const [mobileExpandedCatIds, setMobileExpandedCatIds] = useState(new Set());
  const toggleMobileCat = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    setMobileExpandedCatIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const { items, setIsSidebarOpen } = useCart();
  const { customer, logout, deliveryLocation, updateDeliveryLocation, clearDeliveryLocation } = useCustomer();
  const { navbarSettings } = useStoreSettings();
  const navItems = (navbarSettings?.items || []).filter(item => item.enabled !== false);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [navDropdownClosed, setNavDropdownClosed] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);

  const closeNavDropdown = () => {
    setNavDropdownClosed(true);
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const handleCategoryNavigate = () => {
    setSearchQuery('');
    closeNavDropdown();
  };
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locPinDraft, setLocPinDraft] = useState("");
  const [locStateDraft, setLocStateDraft] = useState("");
  const locationDialogRef = useRef(null);

  useEffect(() => {
    const dialog = locationDialogRef.current;
    if (!dialog) return;
    if (locationModalOpen) {
      setLocPinDraft(deliveryLocation?.pincode || "");
      setLocStateDraft(deliveryLocation?.state || "");
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      if (!dialog.open) dialog.showModal();
      return () => {
        if (dialog.open) dialog.close();
        document.body.style.overflow = prevOverflow;
      };
    } else if (dialog.open) {
      dialog.close();
    }
  }, [locationModalOpen, deliveryLocation]);

  const isAdmin = pathname.startsWith('/admin');
  const isHome = pathname === '/';
  const categorySlug = pathname.startsWith('/category/')
    ? pathname.replace('/category/', '').split('/')[0].split('?')[0]
    : null;
  const currentCategory = categorySlug ? allCategories.find(c => c.slug === categorySlug) : null;
  const currentSubcategories = currentCategory
    ? categories.filter(c => c.parentId === currentCategory.id)
    : [];

  const homeCategories = navCategories.filter(c => !c.parentId);
  const displayHomeCategories = homeCategories.length > 0 ? homeCategories : navCategories;
  const cartCount = items.reduce((sum, i) => sum + i.qty, 0);

  useEffect(() => {
    setMenuOpen(false);
    setCategoriesExpanded(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', closeOnEscape);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', closeOnEscape); };
  }, [menuOpen]);

  if (isAdmin) return children;

  const closeMenu = () => {
    setMenuOpen(false);
    setCategoriesExpanded(false);
  };

  const openCart = () => {
    closeMenu();
    setIsSidebarOpen(true);
  };

  const search = event => {
    event.preventDefault();
    if (pathname !== '/collection') router.push('/collection');
    else document.getElementById('collection-results')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await logout();
    closeMenu();
    router.push('/');
  };

  return (
    <StoreSearchContext.Provider value={{ searchQuery, setSearchQuery }}>
      <div className="mobile-page">
        <AnnouncementBar />
        {/* Mobile Header (active < 1024px) */}
        <header className="header mobile-header">
          <button type="button" className="icon-btn" aria-label="Open navigation menu" onClick={() => setMenuOpen(true)}>
            <FiMenu />
          </button>
          <Link href="/" className="header-center" aria-label={`${business.name} home`} onClick={() => setSearchQuery('')}>
            <BusinessLogo className="store-logo" />
          </Link>
          <div className="header-actions">
            {/* Man icon in the navbar leads to user login or customer account page, not admin panel */}
            <Link
              href={customer ? "/account" : "/login"}
              className="icon-btn customer-account-btn"
              aria-label={customer ? `My Account (${customer.name || customer.phone})` : "Customer Login / Sign Up"}
              title={customer ? "My Account" : "Customer Login"}
            >
              <FiUser />
              {customer && <span className="user-active-dot" aria-hidden="true" />}
            </Link>
            <button type="button" className="icon-btn cart-header-btn" aria-label="Open cart" onClick={openCart}>
              <FiShoppingBag />
              {cartCount > 0 && <span className="cart-badge-count">{cartCount > 99 ? '99+' : cartCount}</span>}
            </button>
          </div>
        </header>

        {/* Mobile Search Wrap (active < 1024px) */}
        <form className="search-wrap mobile-search-wrap" onSubmit={search} role="search">
          <div className="search-box">
            <FiSearch className="search-icon" />
            <input
              type="search"
              placeholder="Search products, categories..."
              aria-label="Search products"
              value={searchQuery}
              onChange={event => setSearchQuery(event.target.value)}
            />
          </div>
        </form>
        <div className="mobile-location-strip">
          <button
            type="button"
            className="location-pill-btn"
            onClick={() => setLocationModalOpen(true)}
          >
            <FiMapPin aria-hidden="true" />
            <span>
              {deliveryLocation?.pincode || deliveryLocation?.state
                ? `Deliver to: ${deliveryLocation.state || ""}${deliveryLocation.state && deliveryLocation.pincode ? " · " : ""}${deliveryLocation.pincode || ""}`
                : "Select State / Pincode"}
            </span>
          </button>
        </div>

        {/* Desktop Header (active >= 1024px) */}
        <header className="desktop-header">
          <div className="desktop-header-inner">
            <Link href="/" className="desktop-logo-link" aria-label={`${business.name} home`} onClick={() => setSearchQuery('')}>
              <BusinessLogo className="desktop-store-logo" />
            </Link>

            <form className="desktop-search-form" onSubmit={search} role="search">
              <div className="desktop-search-box">
                <FiSearch className="desktop-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Search products, categories, accessories..."
                  aria-label="Search products"
                  value={searchQuery}
                  onChange={event => setSearchQuery(event.target.value)}
                />
                <button type="submit" className="desktop-search-btn" aria-label="Search">
                  Search
                </button>
              </div>
            </form>

            <div className="desktop-header-actions">
              <Link
                href="/contact"
                className={`desktop-header-action-item ${pathname === '/contact' ? 'active' : ''}`}
                aria-label="Contact Us"
                title="Contact Us"
              >
                <FiPhoneCall className="desktop-action-icon" aria-hidden="true" />
                <span className="desktop-action-label">Contact Us</span>
              </Link>

              <div className="desktop-profile-dropdown-wrap">
                <Link
                  href={customer ? "/account" : "/login"}
                  className={`desktop-header-action-item customer-account-btn ${pathname === '/login' || pathname === '/account' ? 'active' : ''}`}
                  aria-label={customer ? `My Account (${customer.name || customer.phone})` : "Customer Login / Sign Up"}
                  title={customer ? "My Account" : "Customer Login"}
                >
                  <span className="desktop-user-icon-wrap">
                    <FiUser className="desktop-action-icon" aria-hidden="true" />
                    {customer && <span className="user-active-dot" aria-hidden="true" />}
                  </span>
                  <span className="desktop-action-label">
                    {customer ? (customer.name ? customer.name.split(' ')[0] : customer.phone) : "Sign In"}
                  </span>
                  <FiChevronDown className="profile-chevron-icon" aria-hidden="true" />
                </Link>

                <div className="desktop-profile-flyout">
                  {customer ? (
                    <>
                      <div className="profile-flyout-header">
                        <div className="profile-flyout-avatar">
                          {(customer.name ? customer.name[0] : customer.phone[0] || 'U').toUpperCase()}
                        </div>
                        <div className="profile-flyout-details">
                          <span className="profile-flyout-name">{customer.name || 'Valued Customer'}</span>
                          <span className="profile-flyout-phone">+91 {customer.phone}</span>
                        </div>
                      </div>
                      <div className="profile-flyout-divider" />
                      <Link href="/account" className="profile-flyout-item">
                        <FiUser className="profile-flyout-icon" />
                        <span>My Profile & Orders</span>
                      </Link>
                      <Link href="/track-order" className="profile-flyout-item">
                        <FiTruck className="profile-flyout-icon" />
                        <span>Track Order</span>
                      </Link>
                      <Link href="/affiliate" className="profile-flyout-item profile-affiliate-item">
                        <FiAward className="profile-flyout-icon" />
                        <span>Join Sellers King Info Tech Affiliate Programme</span>
                      </Link>
                      <div className="profile-flyout-divider" />
                      <button type="button" className="profile-flyout-item logout" onClick={handleLogout}>
                        <FiLogOut className="profile-flyout-icon" />
                        <span>Sign Out</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="profile-flyout-guest-header">
                        <span className="profile-guest-title">Customer Account</span>
                        <span className="profile-guest-sub">Login to manage orders & tracking</span>
                      </div>
                      <div className="profile-flyout-divider" />
                      <Link href="/login" className="profile-flyout-item">
                        <FiUser className="profile-flyout-icon" />
                        <span>Sign In / Sign Up</span>
                      </Link>
                      <Link href="/track-order" className="profile-flyout-item">
                        <FiTruck className="profile-flyout-icon" />
                        <span>Track Order</span>
                      </Link>
                      <Link href="/affiliate" className="profile-flyout-item profile-affiliate-item">
                        <FiAward className="profile-flyout-icon" />
                        <span>Join Sellers King Info Tech Affiliate Programme</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                className="desktop-header-action-item desktop-cart-btn"
                aria-label={`Open cart${cartCount > 0 ? `, ${cartCount} items` : ''}`}
                title="Your Cart"
                onClick={openCart}
              >
                <span className="desktop-cart-icon-wrap">
                  <FiShoppingBag className="desktop-action-icon" aria-hidden="true" />
                  {cartCount > 0 && (
                    <span className="desktop-cart-badge">{cartCount > 99 ? '99+' : cartCount}</span>
                  )}
                </span>
                <span className="desktop-action-label">Cart</span>
              </button>
            </div>
          </div>
        </header>

        {/* Desktop Navigation Bar (active >= 1024px) */}
        <nav className="desktop-nav-bar" aria-label="Desktop primary navigation">
          <div className="desktop-nav-inner">
            <div className="desktop-nav-links">
              <Link
                href="/"
                className={`desktop-nav-link ${pathname === '/' ? 'active' : ''}`}
                onClick={() => setSearchQuery('')}
              >
                <FiHome className="desktop-nav-icon" aria-hidden="true" />
                <span>Home</span>
              </Link>
              <div
                className={`desktop-nav-dropdown ${navDropdownClosed ? 'is-closed' : ''}`}
                onMouseLeave={() => setNavDropdownClosed(false)}
              >
                <Link
                  href="/categories"
                  className={`desktop-nav-link ${pathname === '/categories' || pathname.startsWith('/category/') ? 'active' : ''}`}
                  aria-haspopup="true"
                  aria-expanded="false"
                  onClick={handleCategoryNavigate}
                >
                  <FiLayers className="desktop-nav-icon" aria-hidden="true" />
                  <span>All Categories</span>
                  <FiChevronDown className="desktop-dropdown-chevron" aria-hidden="true" />
                </Link>

                <ul className="nav-flyout-menu level-1" role="menu" aria-label="Categories">
                  <li className="nav-flyout-item" role="none">
                    <Link
                      href="/categories"
                      className="nav-flyout-link view-all-link"
                      role="menuitem"
                      onClick={handleCategoryNavigate}
                    >
                      <FiLayers className="nav-flyout-leaf-icon" aria-hidden="true" />
                      <span className="nav-flyout-label"><strong>All Categories (Explore All)</strong></span>
                    </Link>
                  </li>
                  {navCategoryTree.length > 0 && <li className="nav-flyout-divider" role="separator" aria-hidden="true" />}
                  {navCategoryTree.map(parentCat => (
                    <CategoryFlyoutItem
                      key={parentCat.id}
                      category={parentCat}
                      depth={1}
                      onNavigate={handleCategoryNavigate}
                    />
                  ))}
                </ul>
              </div>

              {navItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`desktop-nav-link ${pathname === item.href || (item.href === '/blog' && pathname.startsWith('/blog')) ? 'active' : ''}`}
                >
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
            <button
              type="button"
              className="location-pill-btn desktop-location-pill"
              onClick={() => setLocationModalOpen(true)}
            >
              <FiMapPin aria-hidden="true" />
              <span>
                {deliveryLocation?.pincode || deliveryLocation?.state
                  ? `Deliver to: ${deliveryLocation.state || ""}${deliveryLocation.state && deliveryLocation.pincode ? " · " : ""}${deliveryLocation.pincode || ""}`
                  : "Deliver to: All India"}
              </span>
            </button>
          </div>
        </nav>

        {/* Homepage Circular Categories Row */}
        {isHome && displayHomeCategories.length > 0 && (
          <section id="categories" className="category-strip-section" aria-label="Shop by category">
            <div className="category-strip-inner">
              <div className="category-strip-header">
                <div className="category-strip-title-group">
                  <span className="category-strip-badge">
                    <FaLeaf className="category-strip-badge-icon" aria-hidden="true" />
                    <span>Categories</span>
                  </span>
                  <h2 className="category-strip-title">Shop by Category</h2>
                </div>
                <Link href="/categories" className="category-strip-view-all" aria-label="View all categories" onClick={() => setSearchQuery('')}>
                  <span>View All</span>
                  <FiChevronRight className="category-strip-view-icon" aria-hidden="true" />
                </Link>
              </div>

              <div className="category-row">
                {displayHomeCategories.map((category, index) => (
                  <Link
                    key={category.id}
                    href={`/category/${category.slug}`}
                    className="category-modern"
                    onClick={() => setSearchQuery('')}
                  >
                    <div className={`category-icon-modern tone-${index % 2 === 0 ? 'a' : 'b'}`}>
                      {category.image ? (
                        <img
                          src={category.image}
                          alt={category.name}
                          loading="lazy"
                        />
                      ) : (
                        <FiImage aria-hidden="true" />
                      )}
                    </div>
                    <span className="category-name">{category.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Circular Subcategories Row Under Navbar when viewing a Category with Subcategories */}
        {!isHome && currentSubcategories.length > 0 && (
          <section id="subcategories" className="category-strip-section" aria-label={`${currentCategory?.name || 'Category'} subcategories`}>
            <div className="category-strip-inner">
              <div className="category-strip-header">
                <div className="category-strip-title-group">
                  <span className="category-strip-badge">
                    <FaLeaf className="category-strip-badge-icon" aria-hidden="true" />
                    <span>Subcategories</span>
                  </span>
                  <h2 className="category-strip-title">{currentCategory?.name ? `Shop ${currentCategory.name}` : "Shop by Category"}</h2>
                </div>
                <Link href="/categories" className="category-strip-view-all" aria-label="Explore all categories" onClick={() => setSearchQuery('')}>
                  <span>All Categories</span>
                  <FiChevronRight className="category-strip-view-icon" aria-hidden="true" />
                </Link>
              </div>

              <div className="category-row">
                {currentSubcategories.map((sub, index) => (
                  <Link
                    key={sub.id}
                    href={`/category/${sub.slug}`}
                    className="category-modern"
                    onClick={() => setSearchQuery('')}
                  >
                    <div className={`category-icon-modern tone-${index % 2 === 0 ? 'a' : 'b'}`}>
                      {sub.image ? (
                        <img
                          src={sub.image}
                          alt={sub.name}
                          loading="lazy"
                        />
                      ) : (
                        <FiImage aria-hidden="true" />
                      )}
                    </div>
                    <span className="category-name">{sub.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {children}
        <SiteFooter />

        {/* Hamburger Modal Drawer */}
        {menuOpen && <button className="menu-overlay blur-overlay" aria-label="Close menu overlay" onClick={closeMenu} />}
        <aside className={`side-menu ${menuOpen ? 'open' : ''}`} aria-label="Website navigation menu">
          <div className="side-menu-head">
            <div className="side-menu-title-wrap">
              <span className="side-menu-leaf-badge"><FiLayers /></span>
              <strong>Menu</strong>
            </div>
            <button type="button" className="close-btn-modern" aria-label="Close menu" onClick={closeMenu}>
              <FiX />
            </button>
          </div>

          <div className="side-menu-body">
            <nav className="side-menu-links">
              {/* 1. Home */}
              <Link href="/" className="side-menu-link" onClick={() => { closeMenu(); setSearchQuery(''); }}>
                <div className="side-menu-item-left">
                  <span className="side-menu-icon-wrap"><FiHome /></span>
                  <span className="side-menu-text">Home</span>
                </div>
                <FiChevronRight className="side-menu-arrow" />
              </Link>

              {/* 2. Cart */}
              <button type="button" className="side-menu-link-btn" onClick={openCart}>
                <div className="side-menu-item-left">
                  <span className="side-menu-icon-wrap"><FiShoppingBag /></span>
                  <span className="side-menu-text">Cart</span>
                </div>
                {cartCount > 0 && <span className="menu-cart-count">{cartCount}</span>}
                <FiChevronRight className="side-menu-arrow" />
              </button>

              {/* 3. Categories Dropdown */}
              <div className="side-menu-accordion">
                <button
                  type="button"
                  className={`side-menu-link-btn ${categoriesExpanded ? 'active' : ''}`}
                  onClick={() => setCategoriesExpanded(prev => !prev)}
                  aria-expanded={categoriesExpanded}
                >
                  <div className="side-menu-item-left">
                    <span className="side-menu-icon-wrap"><FiLayers /></span>
                    <span className="side-menu-text">Categories</span>
                  </div>
                  <FiChevronDown className={`accordion-chevron ${categoriesExpanded ? 'rotated' : ''}`} />
                </button>
                {categoriesExpanded && (
                  <div className="accordion-categories-list" id="menu-categories-list">
                    {navCategoryTree.map(category => (
                      <div key={category.id} className="accordion-category-group">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Link
                            href={`/category/${category.slug}`}
                            className="accordion-category-item"
                            style={{ flex: 1, fontWeight: category.children?.length ? 600 : 400 }}
                            onClick={() => { closeMenu(); setSearchQuery(''); }}
                          >
                            <span className="accordion-category-dot">🌿</span>
                            <span className="accordion-category-name">{category.name}</span>
                          </Link>
                          {category.children?.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => toggleMobileCat(category.id, e)}
                              style={{ background: 'none', border: 'none', padding: '10px 14px', cursor: 'pointer', color: '#2563EB' }}
                              aria-label={`Drop down subcategories for ${category.name}`}
                            >
                              <FiChevronDown style={{ transform: mobileExpandedCatIds.has(category.id) ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                            </button>
                          )}
                        </div>
                        {category.children?.length > 0 && mobileExpandedCatIds.has(category.id) && (
                          <div style={{ paddingLeft: '1.25rem', background: 'rgba(38, 120, 74, 0.04)', borderRadius: '6px', margin: '2px 0 6px' }}>
                            {category.children.map(sub => (
                              <Link
                                key={sub.id}
                                href={`/category/${sub.slug}`}
                                className="accordion-category-item"
                                style={{ padding: '8px 10px', fontSize: '0.88rem' }}
                                onClick={() => { closeMenu(); setSearchQuery(''); }}
                              >
                                <span style={{ marginRight: '6px', opacity: 0.6 }}>↳</span>
                                <span>{sub.name}</span>
                                <FiChevronRight className="accordion-item-arrow" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    <Link
                      href="/categories"
                      className="accordion-category-item view-all"
                      onClick={() => { closeMenu(); setSearchQuery(''); }}
                    >
                      <span className="accordion-category-dot">📂</span>
                      <span className="accordion-category-name">All Categories</span>
                      <FiChevronRight className="accordion-item-arrow" />
                    </Link>
                    <Link
                      href="/collection"
                      className="accordion-category-item view-all"
                      onClick={closeMenu}
                    >
                      <span className="accordion-category-dot">🔍</span>
                      <span className="accordion-category-name">Browse All Products</span>
                      <FiChevronRight className="accordion-item-arrow" />
                    </Link>
                  </div>
                )}
              </div>

              {/* Dynamic Navbar CTA Items */}
              {navItems.map(item => (
                <Link key={item.id} href={item.href} className="side-menu-link" onClick={closeMenu}>
                  <div className="side-menu-item-left">
                    <span className="side-menu-icon-wrap">
                      {item.id === 'blog' ? <FiFileText /> : <FaLeaf />}
                    </span>
                    <span className="side-menu-text">{item.label}</span>
                  </div>
                  <FiChevronRight className="side-menu-arrow" />
                </Link>
              ))}

              {/* 5. Checkout */}
              <Link href="/checkout" className="side-menu-link" onClick={closeMenu}>
                <div className="side-menu-item-left">
                  <span className="side-menu-icon-wrap"><FiCreditCard /></span>
                  <span className="side-menu-text">Checkout</span>
                </div>
                <FiChevronRight className="side-menu-arrow" />
              </Link>

              {/* 6. Contact Us */}
              <Link href="/contact" className="side-menu-link" onClick={closeMenu}>
                <div className="side-menu-item-left">
                  <span className="side-menu-icon-wrap"><FiPhoneCall /></span>
                  <span className="side-menu-text">Contact Us</span>
                </div>
                <FiChevronRight className="side-menu-arrow" />
              </Link>

              {/* 7. Account */}
              <Link
                href={customer ? "/account" : "/login"}
                className="side-menu-link"
                onClick={closeMenu}
              >
                <div className="side-menu-item-left">
                  <span className="side-menu-icon-wrap"><FiUser /></span>
                  <span className="side-menu-text">{customer ? "My Account" : "Account (Login / Sign Up)"}</span>
                </div>
                <FiChevronRight className="side-menu-arrow" />
              </Link>
            </nav>
          </div>

          {/* Clean User & Support Footer (No categories pinned at the bottom!) */}
          <div className="side-menu-footer">
            {customer ? (
              <div className="menu-user-card">
                <div className="menu-user-info">
                  <div className="menu-user-left" style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <div className="menu-user-avatar">
                      {(customer.name ? customer.name[0] : customer.phone[0] || 'U').toUpperCase()}
                    </div>
                    <div className="menu-user-details">
                      <p className="menu-user-name">{customer.name || 'Valued Customer'}</p>
                      <p className="menu-user-phone">+91 {customer.phone}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="menu-logout-btn"
                    onClick={handleLogout}
                    aria-label="Log out of account"
                    title="Log out"
                  >
                    <FiLogOut />
                  </button>
                </div>
                <div className="menu-user-profile-links">
                  <Link href="/account" className="menu-user-pill-link" onClick={closeMenu}>
                    <FiUser />
                    <span>My Profile</span>
                  </Link>
                  <Link href="/track-order" className="menu-user-pill-link" onClick={closeMenu}>
                    <FiTruck />
                    <span>Track Order</span>
                  </Link>
                  <Link href="/affiliate" className="menu-user-pill-link menu-affiliate-link" onClick={closeMenu}>
                    <FiAward />
                    <span>Join Sellers King Info Tech Affiliate Programme</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="menu-guest-actions">
                <div className="menu-guest-btns-row">
                  <Link href="/login" className="menu-guest-btn login" onClick={closeMenu}>
                    Log In
                  </Link>
                  <Link href="/login?mode=signup" className="menu-guest-btn signup" onClick={closeMenu}>
                    Sign Up
                  </Link>
                </div>
                <Link href="/affiliate" className="menu-guest-affiliate-link" onClick={closeMenu}>
                  <FiAward />
                  <span>Join Sellers King Info Tech Affiliate Programme</span>
                </Link>
              </div>
            )}
            <div className="menu-support-note">
              <span>Need help? </span>
              <a href={`tel:${business.phone}`} className="menu-support-link">{business.phone}</a>
            </div>
          </div>
        </aside>

        <FloatingCart hidden={menuOpen} />

        <dialog
          ref={locationDialogRef}
          className="location-modal-dialog"
          aria-labelledby="delivery-location-modal-title"
          onCancel={e => {
            e.preventDefault();
            setLocationModalOpen(false);
          }}
          onClick={e => {
            if (e.target === e.currentTarget) setLocationModalOpen(false);
          }}
        >
          <form
            className="location-modal-card"
            onSubmit={e => {
              e.preventDefault();
              updateDeliveryLocation({ state: locStateDraft, pincode: locPinDraft });
              setLocationModalOpen(false);
            }}
          >
            <div className="location-modal-header">
              <div>
                <h2 id="delivery-location-modal-title">Choose Your Delivery Region</h2>
                <p>See products available in your state or pincode and accurate regional delivery fees.</p>
              </div>
              <button
                type="button"
                className="location-modal-close"
                aria-label="Close delivery location dialog"
                onClick={() => setLocationModalOpen(false)}
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            <div className="location-modal-body">
              <label htmlFor="store-loc-pincode">6-Digit Pincode (optional)</label>
              <input
                id="store-loc-pincode"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="e.g. 700001"
                value={locPinDraft}
                onChange={e => {
                  const pin = e.target.value.replace(/\D/g, "").slice(0, 6);
                  setLocPinDraft(pin);
                  if (pin.length === 6) {
                    const detected = getStateFromPincode(pin);
                    if (detected) setLocStateDraft(detected);
                  }
                }}
              />

              <label htmlFor="store-loc-state">State / Union Territory</label>
              <select
                id="store-loc-state"
                value={locStateDraft}
                onChange={e => setLocStateDraft(e.target.value)}
              >
                <option value="">-- All India (Show All Products) --</option>
                {INDIAN_STATES.map(st => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            <div className="location-modal-actions">
              {(deliveryLocation?.state || deliveryLocation?.pincode) && (
                <button
                  type="button"
                  className="location-clear-btn"
                  onClick={() => {
                    clearDeliveryLocation();
                    setLocationModalOpen(false);
                  }}
                >
                  Reset to All India
                </button>
              )}
              <button type="submit" className="location-apply-btn">
                Apply Location
              </button>
            </div>
          </form>
        </dialog>
      </div>
    </StoreSearchContext.Provider>
  );
}
