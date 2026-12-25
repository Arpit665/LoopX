import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ShoppingCart,
  ShieldCheck,
  MapPin,
  Filter,
  Sparkles,
  CheckCircle2,
  Clock,
  UserCheck,
  Building2,
  Factory,
  Plus,
  X,
  Upload,
  Loader2,
  ArrowRightLeft,
  Star,
  Package,
} from 'lucide-react';
import { apiRequest } from '../api';
import { compressListingImage } from '../listingImage';

const MATERIALS = ['All', 'Plastic', 'Metal', 'Paper', 'E-Waste', 'Textile', 'Glass', 'Organic', 'Other'];
const GRADES = ['All', 'A', 'B', 'C'];

const INSPECTION_STAGES = [
  { label: 'Order Placed', desc: 'The lot is reserved for this order.' },
  { label: 'Inspector Assigned', desc: 'A nearby showcase inspector profile is assigned.' },
  { label: 'On the way', desc: 'The automated showcase timeline is progressing.' },
  { label: 'Inspecting', desc: 'Automated checks are preparing the inspection report.' },
  { label: 'Verified · Buyer decision', desc: 'Review the report, then accept or decline the order.' },
  { label: 'Completed', desc: 'The buyer accepted the order; no payment is collected.' },
];
const LEGACY_INSPECTION_STAGES = [
  { label: 'Order Placed', desc: 'The order was recorded.' },
  { label: 'Inspector Assigned', desc: 'An inspector was assigned to the order.' },
  { label: 'On-Site Verification & Weighing', desc: 'Inspection results are being recorded.' },
  { label: 'Physical Inspection Complete', desc: 'The inspection report is complete.' },
];

export default function MarketplaceTab({
  listings = [],
  setListings,
  role,
  setRole,
  marketResetKey = 0,
  accountRole,
  currentUserId,
  certificateSaving = false,
  onOpenSellerFlow,
  onRefreshListings,
  onIssueCertificate,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMaterial, setSelectedMaterial] = useState('All');
  const [selectedGrade, setSelectedGrade] = useState('All');
  const [maxPrice, setMaxPrice] = useState(500);
  const [cart, setCart] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [actionError, setActionError] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [decisionOrderId, setDecisionOrderId] = useState('');

  const [activeTab, setActiveTab] = useState('market'); // 'market' | 'orders' | 'cart'
  const [checkoutItem, setCheckoutItem] = useState(null);
  const [showSellerModal, setShowSellerModal] = useState(false);

  const refreshOrders = async () => {
    const { orders: loadedOrders } = await apiRequest('/api/orders');
    setOrders(loadedOrders);
  };

  const handleRefreshOrders = async () => {
    setLoadingOrders(true);
    try {
      await refreshOrders();
    } catch (error) {
      setActionError(`Orders could not be refreshed: ${error.message}`);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    if (!accountRole) {
      setOrders([]);
      return;
    }
    let active = true;
    setLoadingOrders(true);
    refreshOrders()
      .catch((error) => {
        if (active) setActionError(`Orders could not be loaded: ${error.message}`);
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [accountRole, currentUserId]);

  const hasPendingInspection = orders.some((order) =>
    order.inspectionMode === 'demo_inspector'
      ? order.buyerDecisionRequired === true
        ? order.stage < 4 || order.status === 'awaiting_buyer_decision'
        : order.stage < 5
      : ['awaiting_inspector', 'inspector_assigned', 'inspection_in_progress', 'certified']
          .includes(order.status)
  );
  useEffect(() => {
    if (activeTab !== 'orders' || !hasPendingInspection || !accountRole) return undefined;
    const intervalId = window.setInterval(() => {
      refreshOrders().catch((error) => {
        setActionError(`Queued orders could not be refreshed: ${error.message}`);
      });
    }, 3000);
    return () => window.clearInterval(intervalId);
  }, [activeTab, accountRole, currentUserId, hasPendingInspection]);

  useEffect(() => {
    setCart([]);
    setActionError('');
  }, [currentUserId]);

  useEffect(() => {
    setActiveTab('market');
    setSearchQuery('');
    setSelectedMaterial('All');
    setSelectedGrade('All');
    setMaxPrice(500);
  }, [marketResetKey]);

  const [newLot, setNewLot] = useState({
    title: '',
    material: 'Plastic',
    grade: 'A',
    pricePerKg: '',
    weightKg: '',
    location: '',
    notes: '',
    aiEstimate: false,
    imageFile: null,
    imagePreview: '',
  });
  const [scanLoading, setScanLoading] = useState(false);
  const [scanStatus, setScanStatus] = useState('');

  const filteredListings = useMemo(() => {
    return listings.filter((item) => {
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.seller.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesMaterial = selectedMaterial === 'All' || item.material === selectedMaterial;
      const matchesGrade = selectedGrade === 'All' || item.grade === selectedGrade;
      const matchesPrice = item.pricePerKg <= maxPrice;
      return matchesSearch && matchesMaterial && matchesGrade && matchesPrice;
    });
  }, [listings, searchQuery, selectedMaterial, selectedGrade, maxPrice]);

  const handleAddToCart = (item) => {
    setCart((prev) => (prev.find((c) => c.id === item.id) ? prev : [...prev, item]));
  };

  const handlePlaceOrder = async (item) => {
    setActionError('');
    if (item.showcase) {
      setActionError('Showcase listings are not available for purchase.');
      return;
    }
    if (item.status !== 'open') {
      setActionError('This lot is no longer available.');
      return;
    }
    if (accountRole !== 'buyer' || role !== 'buyer') {
      setActionError('Sign in with a Buyer account to place an order.');
      return;
    }

    setSubmittingOrder(true);
    try {
      const { order } = await apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          listingId: item.id,
          quantityKg: item.weightKg,
        }),
      });
      setOrders((previous) => [order, ...previous]);
      setCart((previous) => previous.filter((cartItem) => cartItem.id !== item.id));
      setCheckoutItem(null);
      setActiveTab('orders');
      if (onRefreshListings) {
        onRefreshListings().catch((error) => {
          setActionError(`Order placed, but listings could not refresh: ${error.message}`);
        });
      }
    } catch (error) {
      setActionError(`Order could not be placed: ${error.message}`);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleBuyerDecision = async (order, decision) => {
    setActionError('');
    setDecisionOrderId(order.id);
    try {
      const { order: updatedOrder } = await apiRequest(
        `/api/orders/${encodeURIComponent(order.id)}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ decision }),
        }
      );
      setOrders((previous) =>
        previous.map((savedOrder) =>
          savedOrder.id === updatedOrder.id ? updatedOrder : savedOrder
        )
      );
      if (onRefreshListings) {
        onRefreshListings().catch((error) => {
          setActionError(`Decision saved, but listings could not refresh: ${error.message}`);
        });
      }
    } catch (error) {
      setActionError(`Buyer decision could not be saved: ${error.message}`);
    } finally {
      setDecisionOrderId('');
    }
  };

  const handleAiScan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanLoading(true);
    setScanStatus('Scanning image with Gemini AI...');

    try {
      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      setNewLot((prev) => ({
        ...prev,
        imageFile: file,
        imagePreview: String(base64),
        aiEstimate: false,
      }));

      const data = await apiRequest('/api/grade-material', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
        }),
      });

      setNewLot((prev) => ({
        ...prev,
        material: data.material || prev.material,
        grade: data.grade || prev.grade,
        weightKg: data.estimatedWeightKg || prev.weightKg,
        notes: data.notes || prev.notes,
        aiEstimate: true,
        title: prev.title || `${data.material} Industrial Waste Lot (Grade ${data.grade})`,
      }));
      setScanStatus(
        `AI estimate: ${data.material} • Grade ${data.grade} (${data.confidence}% confidence). Confirm with a physical inspection.`
      );
    } catch (err) {
      setScanStatus(`Backend error: ${err.message}. Make sure the API server is running on port 5001.`);
    } finally {
      setScanLoading(false);
    }
  };

  const handleCreateListing = async (e) => {
    e.preventDefault();
    if (!newLot.title || !newLot.pricePerKg || !newLot.weightKg) return;
    setActionError('');
    if (accountRole !== 'generator' || role !== 'seller') {
      setActionError('Sign in with a Generator account to publish a listing.');
      return;
    }
    try {
      const imageDataUrl = newLot.imageFile
        ? await compressListingImage(newLot.imageFile)
        : '';
      const { listing } = await apiRequest('/api/listings', {
        method: 'POST',
        body: JSON.stringify({
          title: newLot.title,
          material: newLot.material,
          grade: newLot.grade,
          pricePerKg: Number(newLot.pricePerKg),
          weightKg: Number(newLot.weightKg),
          location: newLot.location,
          notes: newLot.notes,
          aiEstimate: newLot.aiEstimate,
          imageDataUrl,
        }),
      });
      if (setListings) {
        setListings((previous) => [{
          id: listing.id,
          title: listing.title,
          material: listing.material,
          grade: listing.grade,
          pricePerKg: listing.pricePerKg,
          weightKg: listing.availableWeightKg,
          location: listing.location,
          seller: listing.sellerName,
          rating: 0,
          verified: false,
          notes: listing.notes,
          image: listing.image || '',
          status: listing.status || 'open',
          showcase: listing.showcase === true,
          aiEstimate: listing.aiEstimate,
        }, ...previous.filter((item) => item.id !== listing.id)]);
      }
      setNewLot({
        title: '',
        material: 'Plastic',
        grade: 'A',
        pricePerKg: '',
        weightKg: '',
        location: '',
        notes: '',
        aiEstimate: false,
        imageFile: null,
        imagePreview: '',
      });
      setScanStatus('');
      setShowSellerModal(false);
    } catch (error) {
      setActionError(`Listing could not be published: ${error.message}`);
    }
  };

  if (!role && accountRole !== 'admin' && accountRole !== 'inspector') {
    return (
      <div className="role-gate min-h-[calc(100vh-72px)] text-emerald-50 flex flex-col items-center justify-center p-6">
        <div className="role-gate-inner max-w-4xl w-full text-center space-y-6">
          <div className="role-gate-pill inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-sm font-medium">
            <Sparkles className="w-4 h-4" /> CircuLoop • Team LoopX B2B Exchange
          </div>
          <h1 className="role-gate-title text-4xl md:text-5xl font-bold tracking-tight">
            <span className="text-emerald-400">Industrial Waste</span> Marketplace
          </h1>
          <p className="role-gate-copy text-emerald-200/80 max-w-2xl mx-auto text-lg">
            Browse shared listings or publish waste lots. Orders are recorded for follow-up; no payment or escrow provider is currently connected.
          </p>

          <div className="role-gate-grid grid md:grid-cols-2 gap-6 pt-4">
            <button
              onClick={() => {
                setRole('buyer');
                setActiveTab('market');
              }}
              className="role-gate-card group text-left p-8 rounded-2xl border transition-all"
            >
              <div className="role-gate-icon w-12 h-12 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-5">
                <Building2 className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold mb-2">Industry B2B Buyer</h2>
              <p className="text-emerald-200/75 text-sm mb-5">
                Browse material listings, filter by grade and price, and record an order for an available lot.
              </p>
              <span className="inline-flex items-center gap-2 text-emerald-400 font-medium text-sm group-hover:translate-x-1 transition-transform">
                Enter Marketplace →
              </span>
            </button>

            <button
              onClick={() => {
                if (onOpenSellerFlow) {
                  onOpenSellerFlow();
                } else {
                  setRole('seller');
                  setActiveTab('market');
                }
              }}
              className="role-gate-card role-gate-card-seller group text-left p-8 rounded-2xl border transition-all"
            >
              <div className="role-gate-icon w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-5">
                <Factory className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-semibold mb-2">Seller / Waste Generator</h2>
              <p className="text-emerald-200/75 text-sm mb-5">
                Sign in as a Waste Generator to scan a lot, review the estimate, and publish a priced listing.
              </p>
              <span className="inline-flex items-center gap-2 text-amber-400 font-medium text-sm group-hover:translate-x-1 transition-transform">
                Open AI Scan & List →
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="marketplace-shell text-emerald-50">
      <div className="market-subnav border-b border-emerald-800/70 bg-emerald-950/60">
        <div className="market-toolbar max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-4 justify-between">
          <div className="market-search-wrap flex-1 max-w-xl relative min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search HDPE flakes, aluminium, PCB, city..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="market-search w-full pl-9 pr-4 py-2 rounded-lg border text-sm placeholder-emerald-400/70 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            {accountRole !== 'admin' && accountRole !== 'inspector' && (
            <button
              onClick={() => {
                if (role === 'buyer' && onOpenSellerFlow) {
                  if (accountRole !== 'generator') {
                    setActionError('Use a Generator account to create listings.');
                  } else {
                    onOpenSellerFlow();
                  }
                } else {
                  setRole(role === 'buyer' ? 'seller' : 'buyer');
                }
              }}
              className="market-control-button inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border transition"
            >
              <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
              Switch to {role === 'buyer' ? 'Seller (AI Scan)' : 'Buyer'}
            </button>
            )}

            {role === 'seller' && (
              <button
                onClick={() => setShowSellerModal(true)}
                className="market-control-button inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 text-emerald-950 font-semibold hover:bg-amber-400 transition"
              >
                <Plus className="w-4 h-4" /> List New Batch
              </button>
            )}

            <button
              onClick={() => setActiveTab('orders')}
              className={`market-control-button inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border transition ${
                activeTab === 'orders'
                  ? 'is-active bg-emerald-500 text-emerald-950 border-emerald-400 font-semibold'
                  : 'bg-emerald-900 border-emerald-700 hover:border-emerald-400'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Orders & Inspections ({orders.length})
            </button>

            {role === 'buyer' && accountRole === 'buyer' && (
              <button
                onClick={() => setActiveTab('cart')}
                className={`market-control-button inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border transition ${
                  activeTab === 'cart'
                    ? 'is-active bg-emerald-500 text-emerald-950 border-emerald-400 font-semibold'
                    : 'bg-emerald-900 border-emerald-700 hover:border-emerald-400'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                Cart ({cart.length})
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="market-content max-w-7xl mx-auto px-4 py-6">
        {actionError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
            {actionError}
          </div>
        )}
        {activeTab === 'market' && (
          <div className="market-layout flex flex-col lg:flex-row gap-6">
            <aside className="market-filter-panel lg:w-64 shrink-0 space-y-5 border rounded-2xl p-5 h-fit">
              <div className="market-filter-heading flex items-center gap-2 font-semibold border-b border-emerald-800 pb-3">
                <Filter className="w-4 h-4" /> Filters
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-emerald-400 mb-2">
                  Waste Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MATERIALS.map((mat) => (
                    <button
                      key={mat}
                      onClick={() => setSelectedMaterial(mat)}
                      className={`market-filter-chip px-2.5 py-1 rounded-md text-xs font-medium transition ${
                        selectedMaterial === mat
                          ? 'bg-emerald-500 text-emerald-950'
                          : 'bg-emerald-950/70 text-emerald-200 border border-emerald-800 hover:border-emerald-500'
                      }`}
                    >
                      {mat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-emerald-400 mb-2">
                  Quality Grade
                </label>
                <div className="flex gap-2">
                  {GRADES.map((g) => (
                    <button
                      key={g}
                      onClick={() => setSelectedGrade(g)}
                      className={`flex-1 py-1.5 rounded-md text-xs font-semibold transition ${
                        selectedGrade === g
                          ? 'bg-emerald-500 text-emerald-950'
                          : 'bg-emerald-950/70 text-emerald-200 border border-emerald-800 hover:border-emerald-500'
                      }`}
                    >
                      {g === 'All' ? 'All' : `Grade ${g}`}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs text-emerald-300 mb-2">
                  <span className="uppercase tracking-wider text-emerald-400">Max Price</span>
                  <span className="font-semibold">₹{maxPrice}/kg</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="500"
                  step="10"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-emerald-400"
                />
              </div>
            </aside>

            <section className="flex-1">
              <div className="market-section-title flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold">
                    Waste Marketplace{' '}
                  <span className="text-sm font-normal text-emerald-400">
                    ({filteredListings.length} lots)
                  </span>
                </h2>
              </div>

              <div className="market-listing-grid grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredListings.length === 0 ? (
                  <div className="market-empty-state sm:col-span-2 xl:col-span-3 rounded-2xl border p-10 text-center text-emerald-200">
                    No batches match these filters. Try clearing filters or searching another material.
                  </div>
                ) : filteredListings.map((item) => (
                  <div
                    key={item.id}
                    className="market-listing-card rounded-2xl border overflow-hidden flex flex-col transition"
                  >
                    <div className="market-listing-image relative h-44">
                      <img
                        src={item.image || 'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=600&q=80'}
                        alt={item.title}
                        className="w-full h-full object-cover opacity-90"
                      />
                      <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-950/90 text-emerald-300 border border-emerald-700">
                        {item.material}
                      </span>
                      <span className="absolute top-2 right-2 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500 text-emerald-950">
                        Grade {item.grade}
                      </span>
                    </div>

                    <div className="market-card-body p-4 flex-1 flex flex-col">
                      <h3 className="market-card-title font-semibold text-base line-clamp-2 mb-1">{item.title}</h3>
                      <div className="flex items-center gap-2 text-xs text-emerald-300/80 mb-2">
                        <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" /> {item.rating}
                        </span>
                        <span>• {item.seller}</span>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-emerald-300/75 mb-3">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" /> {item.location}
                      </div>
                      <p className="text-xs text-emerald-200/70 mb-4 line-clamp-2">{item.notes}</p>

                      <div className="mt-auto pt-3 border-t border-emerald-800/80">
                        <div className="flex items-baseline justify-between mb-3">
                          <div>
                            <span className="text-xl font-bold text-emerald-300">₹{item.pricePerKg}</span>
                            <span className="text-xs text-emerald-400">/kg</span>
                          </div>
                          <span className="text-xs text-emerald-300 font-medium">
                            {item.weightKg} kg available
                          </span>
                        </div>

                        {item.showcase ? (
                          <div className="text-center py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300">
                            Showcase listing · Not available for purchase
                          </div>
                        ) : role === 'buyer' && accountRole === 'buyer' && item.status === 'open' ? (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleAddToCart(item)}
                              className="market-card-action flex-1 py-2 rounded-lg text-xs font-semibold bg-emerald-950 border border-emerald-700 hover:border-emerald-400 transition"
                            >
                              Add to Cart
                            </button>
                            <button
                              onClick={() => setCheckoutItem(item)}
                              className="market-primary-button market-card-action flex-1 py-2 rounded-lg text-xs font-bold transition"
                            >
                              Inspect before buying
                            </button>
                          </div>
                        ) : item.status !== 'open' ? (
                          <div className="text-center py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-300">
                            This lot is no longer available
                          </div>
                        ) : (
                          <div className="text-center py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-800 text-xs text-emerald-400">
                            Lot Value: ₹{(item.pricePerKg * item.weightKg).toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'cart' && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold">Your Cart ({cart.length})</h2>
              <button
                onClick={() => setActiveTab('market')}
                className="text-sm text-emerald-400 hover:underline"
              >
                ← Back to Market
              </button>
            </div>
            {cart.length === 0 ? (
              <div className="market-empty-state p-10 text-center rounded-2xl border text-emerald-300">
                Your cart is empty. Browse the marketplace to add waste batches.
              </div>
            ) : (
              cart.map((item) => (
                <div
                  key={item.id}
                  className="market-cart-row p-4 border flex items-center justify-between gap-4"
                >
                  <div>
                    <h3 className="font-semibold">{item.title}</h3>
                    <p className="text-xs text-emerald-300">
                      {item.weightKg} kg × ₹{item.pricePerKg}/kg ={' '}
                      <span className="font-bold text-emerald-400">
                        ₹{(item.weightKg * item.pricePerKg).toLocaleString('en-IN')}
                      </span>
                    </p>
                  </div>
                  <button
                    onClick={() => setCheckoutItem(item)}
                    className="px-4 py-2 rounded-lg bg-emerald-500 text-emerald-950 font-semibold text-sm hover:bg-emerald-400"
                  >
                    Review Order
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="market-orders max-w-4xl mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Orders & On-Site Verification Tracker</h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleRefreshOrders}
                  disabled={loadingOrders}
                  className="text-sm text-emerald-400 hover:underline disabled:opacity-50"
                >
                  {loadingOrders ? 'Refreshing…' : 'Refresh Orders'}
                </button>
                <button
                  onClick={() => setActiveTab('market')}
                  className="text-sm text-emerald-400 hover:underline"
                >
                  ← Back to Market
                </button>
              </div>
            </div>
            {loadingOrders ? (
              <p className="text-center text-emerald-300">Loading orders…</p>
            ) : orders.length === 0 ? (
              <div className="market-empty-state p-10 text-center rounded-2xl border text-emerald-300">
                No orders yet. Orders you place or listings purchased from you will appear here.
              </div>
            ) : (
              orders.map((order) => {
                const isDemoVerification =
                  order.demoVerification === true ||
                  order.inspectionSimulation === true ||
                  ['demo_inspector', 'database_simulated'].includes(order.inspectionMode);
                const progressSteps = isDemoVerification
                  ? INSPECTION_STAGES
                  : LEGACY_INSPECTION_STAGES;
                const progressStage =
                  order.status === 'completed'
                    ? Math.max(order.stage, progressSteps.length - 1)
                    : order.stage;
                const displayStatus =
                  (order.inspectorAssignmentStatus === 'assigning' ||
                    (isDemoVerification && order.status === 'awaiting_inspector')) &&
                  order.stage < 1
                    ? 'Assigning inspector'
                    : {
                        awaiting_inspector: 'Inspection pending',
                        inspection_in_progress: 'Inspection in progress',
                        certified: 'Verified',
                        awaiting_buyer_decision: 'Buyer decision needed',
                        buyer_declined: 'Buyer declined',
                      }[order.status] || order.status.replaceAll('_', ' ');
                const estimateWeight =
                  order.inspectionReport?.estimatedWeightKg ??
                  order.estimatedWeightKg ??
                  order.quantityKg;
                const estimateGrade =
                  order.inspectionReport?.estimatedGrade ??
                  order.estimatedGrade ??
                  order.item.grade;
                return (
                  <div
                    key={order.id}
                    className="market-order-card rounded-2xl border p-5 space-y-5"
                  >
                    <div className="flex flex-wrap justify-between gap-3 border-b border-emerald-800 pb-4">
                      <div>
                        <div className="text-xs text-emerald-400 font-mono">
                          {order.orderId} • {order.createdAt?.toDate
                            ? order.createdAt.toDate().toLocaleString()
                            : order.createdAt || ''}
                        </div>
                        <h3 className="text-lg font-bold">{order.item.title}</h3>
                        <div className="text-sm text-emerald-300">
                          Total:{' '}
                          <span className="font-semibold text-white">
                            ₹{order.totalAmount.toLocaleString('en-IN')}
                          </span>{' '}
                          ({order.quantityKg} kg) · {displayStatus}
                        </div>
                        <p className="mt-2 text-xs text-amber-200">{order.paymentNotice}</p>
                      </div>
                      {order.inspector && (
                        <div className="market-audit-panel p-3 rounded-xl border text-xs space-y-1">
                          <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                            <UserCheck className="w-4 h-4" />
                            {isDemoVerification ? 'Automated showcase profile' : 'Assigned inspector'}
                          </div>
                          <div className="font-bold text-sm">{order.inspector.name}</div>
                          {(order.inspector.area || order.inspector.city) && (
                            <div>
                              {[order.inspector.area, order.inspector.city].filter(Boolean).join(', ')}
                            </div>
                          )}
                          <div>
                            {order.inspectorDistanceKm == null
                              ? 'Distance unavailable for this pickup area'
                              : `Approx. ${order.inspectorDistanceKm} km from seller pickup`}
                          </div>
                          {(order.inspectorAssignmentStatus === 'assigning' ||
                            (isDemoVerification && order.status === 'awaiting_inspector')) &&
                            order.stage < 1 && (
                            <div className="pt-1 text-amber-200">
                              {order.inspectorLocationKnown
                                ? 'Assigning inspector — using the closest available showcase inspector.'
                                : 'Assigning inspector — this pickup area is not in the location map, so distance is unavailable.'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="market-progress-track w-full rounded-full overflow-hidden">
                      <div
                        className="market-progress-value h-full transition-all duration-300"
                        style={{ width: `${((progressStage + 1) / progressSteps.length) * 100}%` }}
                      />
                    </div>

                    <div className={`grid sm:grid-cols-2 ${progressSteps.length === 6 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-3`}>
                      {progressSteps.map((st, idx) => {
                        const done = idx <= progressStage;
                        const ts = order.stageTimestamps?.[idx];
                        const timestamp = ts?.toDate ? ts.toDate().toLocaleString() : ts;
                        return (
                          <div
                            key={st.label}
                            className={`market-stage-card text-left p-3 rounded-xl border text-xs ${
                              done
                                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-50'
                                : 'bg-emerald-950/50 border-emerald-800 text-emerald-400/60'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-semibold mb-1">
                              {done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <Clock className="w-4 h-4" />
                              )}
                              Step {idx + 1}
                            </div>
                            <div className="font-medium mb-0.5">
                              {st.label}
                            </div>
                            <div className="text-[11px] opacity-80">
                              {st.desc}
                            </div>
                            {ts && (
                              <div className="text-[10px] text-emerald-300/90 mt-1.5 font-mono">
                                {timestamp}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {(progressStage >= 4 || order.status === 'completed') &&
                      order.verifiedWeightKg != null && (
                      <div className="market-audit-panel rounded-xl border p-4 space-y-3">
                        <div className="font-semibold text-white">Inspection report</div>
                        <div className="grid sm:grid-cols-2 gap-3 text-sm">
                          <div className="rounded-lg border border-emerald-800 p-3">
                            <div className="text-xs text-emerald-300">
                              Estimate ({order.inspectionReport?.estimateSource || order.estimateSource || 'Listing estimate'})
                            </div>
                            <div>Grade {estimateGrade} · {estimateWeight} kg</div>
                          </div>
                          <div className="rounded-lg border border-emerald-800 p-3">
                            <div className="text-xs text-emerald-300">
                              {isDemoVerification ? 'Showcase inspector check' : 'Inspector check'}
                            </div>
                            <div>Grade {order.verifiedGrade} · {order.verifiedWeightKg} kg</div>
                          </div>
                        </div>
                        <p className="text-xs text-emerald-200">
                          {order.inspectionReport?.note || order.moistureNote}
                        </p>
                      </div>
                    )}

                    {order.buyerDecisionRequired === true &&
                      order.status === 'awaiting_buyer_decision' && (
                      <div className="market-audit-panel rounded-xl border p-4 space-y-3">
                        {currentUserId === order.buyerUid ? (
                          <>
                            <div className="font-semibold text-white">
                              Do you want to proceed with this lot?
                            </div>
                            <p className="text-xs text-emerald-200">
                              Accept to complete the order, or decline to release the lot back to the marketplace.
                              No payment is collected. Seller tokens are credited only if you accept.
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleBuyerDecision(order, 'accept')}
                                disabled={Boolean(decisionOrderId)}
                                className="market-primary-button px-4 py-2 rounded-lg font-semibold disabled:cursor-wait disabled:opacity-60 transition"
                              >
                                {decisionOrderId === order.id ? 'Saving…' : 'Accept & complete order'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleBuyerDecision(order, 'decline')}
                                disabled={Boolean(decisionOrderId)}
                                className="px-4 py-2 rounded-lg border border-emerald-700 text-emerald-100 hover:border-rose-400 disabled:cursor-wait disabled:opacity-60 transition"
                              >
                                Decline & release lot
                              </button>
                            </div>
                          </>
                        ) : (
                          <p className="text-sm text-amber-100">
                            Inspection report ready. Waiting for the buyer to decide; seller tokens are credited only if the buyer accepts.
                          </p>
                        )}
                      </div>
                    )}
                    {order.status === 'buyer_declined' && (
                      <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-sm text-amber-100">
                        The buyer declined. The lot is available again; no seller tokens were awarded. The inspection certificate remains available.
                      </div>
                    )}

                    {(progressStage >= 4 || order.status === 'completed') && (
                      <div className="market-certified-box p-3 border text-xs text-emerald-100 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {isDemoVerification ? 'SHOWCASE REPORT:' : 'Verified:'}{' '}
                          <strong>Grade {order.verifiedGrade}</strong> •{' '}
                          <strong>{order.verifiedWeightKg} kg</strong> checked
                          {order.moistureNote ? ` • Note: ${order.moistureNote}` : ''}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {(order.certificateId || !isDemoVerification) && (
                            <button
                              type="button"
                              onClick={() => onIssueCertificate(order)}
                              disabled={certificateSaving}
                              className="market-primary-button px-3 py-1.5 rounded-lg font-semibold disabled:cursor-wait disabled:opacity-60 transition"
                            >
                              {certificateSaving ? 'Loading Certificate…' : 'View Impact Certificate'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {checkoutItem && (
        <div className="market-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="market-modal-panel w-full max-w-md rounded-2xl border p-6 space-y-4">
            <div className="flex justify-between items-start">
              <h3 className="text-xl font-bold">Request inspection before buying</h3>
              <button onClick={() => setCheckoutItem(null)} className="text-emerald-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="market-audit-panel p-4 rounded-xl border space-y-1 text-sm">
              <div className="font-semibold">{checkoutItem.title}</div>
              <div className="text-emerald-300">
                Seller: {checkoutItem.seller} ({checkoutItem.location})
              </div>
              <div className="text-emerald-300">
                Quantity: {checkoutItem.weightKg} kg × ₹{checkoutItem.pricePerKg}/kg
              </div>
              <div className="text-lg font-bold text-emerald-400 pt-1">
                Order value: ₹{(checkoutItem.weightKg * checkoutItem.pricePerKg).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="market-audit-panel p-3 rounded-xl border text-xs text-emerald-200 flex gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              Automated showcase checks are used; no physical site visit occurs. The lot is reserved while the report is prepared. After review, you can accept or decline. No payment is collected.
            </div>
            {actionError.startsWith('Order could not be placed:') && (
              <p role="alert" className="rounded-lg border border-rose-400/50 bg-rose-950/60 p-3 text-sm text-rose-100">
                {actionError}
              </p>
            )}
            <button
              onClick={() => handlePlaceOrder(checkoutItem)}
              disabled={submittingOrder}
              className="market-primary-button w-full py-2.5 rounded-lg font-bold transition"
            >
              {submittingOrder ? 'Requesting inspection…' : 'Request inspection'}
            </button>
          </div>
        </div>
      )}

      {showSellerModal && (
        <div className="market-modal-backdrop fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="market-modal-panel w-full max-w-lg rounded-2xl border p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-bold">List New Waste Batch</h3>
              <button onClick={() => setShowSellerModal(false)} className="text-emerald-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <label className="market-audit-panel block p-4 rounded-xl border-2 border-dashed hover:border-emerald-400 cursor-pointer text-center transition">
              <input type="file" accept="image/*" onChange={handleAiScan} className="hidden" />
              {scanLoading ? (
                <div className="flex items-center justify-center gap-2 text-emerald-300 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Analyzing image via Gemini AI...
                </div>
              ) : (
                <div className="space-y-1">
                  <Upload className="w-5 h-5 text-emerald-400 mx-auto" />
                  <div className="text-sm font-semibold text-emerald-200">
                    Scan Waste Photo with AI (Auto-fill)
                  </div>
                  <div className="text-xs text-emerald-400/80">
                    Calls your backend <code>/api/grade-material</code>
                  </div>
                </div>
              )}
            </label>
            {scanStatus && (
              <div className="market-audit-panel text-xs px-3 py-2 rounded-lg border text-emerald-200">
                {scanStatus}
              </div>
            )}
            {newLot.imagePreview && (
              <img
                src={newLot.imagePreview}
                alt="Selected listing image"
                className="max-h-48 w-full rounded-xl object-contain"
              />
            )}

            <form onSubmit={handleCreateListing} className="space-y-3 text-sm">
              <input
                required
                placeholder="Batch Title (e.g. Clean PET Bottles)"
                value={newLot.title}
                onChange={(e) => setNewLot({ ...newLot, title: e.target.value })}
                className="app-field w-full px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newLot.material}
                  onChange={(e) => setNewLot({ ...newLot, material: e.target.value })}
                  className="app-field px-3 py-2 rounded-lg"
                >
                  {MATERIALS.filter((m) => m !== 'All').map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <select
                  value={newLot.grade}
                  onChange={(e) => setNewLot({ ...newLot, grade: e.target.value })}
                  className="app-field px-3 py-2 rounded-lg"
                >
                  <option value="A">Grade A</option>
                  <option value="B">Grade B</option>
                  <option value="C">Grade C</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Price per kg (₹)"
                  value={newLot.pricePerKg}
                  onChange={(e) => setNewLot({ ...newLot, pricePerKg: e.target.value })}
                  className="app-field px-3 py-2 rounded-lg"
                />
                <input
                  required
                  type="number"
                  min="0.5"
                  step="0.5"
                  placeholder="Weight (kg)"
                  value={newLot.weightKg}
                  onChange={(e) => setNewLot({ ...newLot, weightKg: e.target.value })}
                  className="app-field px-3 py-2 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Location (City, State)"
                  value={newLot.location}
                  onChange={(e) => setNewLot({ ...newLot, location: e.target.value })}
                  className="app-field px-3 py-2 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Notes on purity & resale readiness"
                value={newLot.notes}
                onChange={(e) => setNewLot({ ...newLot, notes: e.target.value })}
                className="app-field w-full px-3 py-2 rounded-lg"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-amber-500 text-emerald-950 font-bold hover:bg-amber-400 transition flex items-center justify-center gap-2"
              >
                <Package className="w-4 h-4" /> Publish Batch to Live Market
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}