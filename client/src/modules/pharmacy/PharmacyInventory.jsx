import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Edit2, Package, Pill, Plus, Search } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ROLES } from '../../utils/roles';
import Modal from '../../components/Modal';
import { formatCurrency } from '../../utils/formatters';
import {
  isFutureDate,
  isNonNegativeNumber,
  isPositiveNumber,
  isRequired,
  validateFields,
} from '../../utils/validators';
import ProcessPrescription from './ProcessPrescription';

const EMPTY_MED = {
  name: '',
  batch_no: '',
  stock_quantity: '100',
  unit_price: '50.00',
  expiry_date: '',
  reorder_level: '20',
};

export default function PharmacyInventory() {
  const { user } = useAuth();
  const canManage = [ROLES.ADMIN, ROLES.PHARMACIST].includes(user?.role_name);

  const [tab, setTab] = useState('inventory');
  const [medicines, setMedicines] = useState([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [medForm, setMedForm] = useState(EMPTY_MED);
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/pharmacy/inventory', {
        params: {
          search: search.trim() || undefined,
          low_stock: filterMode === 'low_stock' ? 'true' : undefined,
          expiring_soon: filterMode === 'expiring_soon' ? 'true' : undefined,
        },
      });
      setMedicines(data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pharmacy inventory.');
    } finally {
      setLoading(false);
    }
  }, [search, filterMode]);

  useEffect(() => {
    const timer = setTimeout(fetchInventory, 200);
    return () => clearTimeout(timer);
  }, [fetchInventory]);

  const openAddModal = () => {
    setEditingMed(null);
    setFieldErrors({});
    setMedForm(EMPTY_MED);
    setModalOpen(true);
  };

  const openEditModal = (med) => {
    setEditingMed(med);
    setFieldErrors({});
    setMedForm({
      name: med.name || '',
      batch_no: med.batch_no || '',
      stock_quantity: String(med.stock_quantity ?? 0),
      unit_price: String(med.unit_price ?? 0),
      expiry_date: med.expiry_date ? String(med.expiry_date).slice(0, 10) : '',
      reorder_level: String(med.reorder_level ?? 20),
    });
    setModalOpen(true);
  };

  const handleSaveMed = async (e) => {
    e.preventDefault();
    const { errors, isValid } = validateFields({
      name: isRequired(medForm.name, 'Medicine name is required'),
      batch_no: isRequired(medForm.batch_no, 'Batch number is required'),
      stock_quantity: isNonNegativeNumber(
        medForm.stock_quantity,
        'Stock quantity must be 0 or greater'
      ),
      unit_price: isPositiveNumber(medForm.unit_price, 'Unit price must be greater than 0'),
      expiry_date: editingMed
        ? isRequired(medForm.expiry_date, 'Expiry date is required')
        : isFutureDate(medForm.expiry_date, 'Expiry date must be a valid future date'),
      reorder_level: isNonNegativeNumber(
        medForm.reorder_level,
        'Reorder level must be 0 or greater'
      ),
    });
    setFieldErrors(errors);
    if (!isValid) return;

    setError('');
    const payload = {
      name: medForm.name,
      batch_no: medForm.batch_no,
      stock_quantity: Number(medForm.stock_quantity),
      unit_price: Number(medForm.unit_price),
      expiry_date: medForm.expiry_date,
      reorder_level: Number(medForm.reorder_level),
    };

    try {
      if (editingMed) {
        await api.put(`/pharmacy/inventory/${editingMed.medicine_id}`, payload);
      } else {
        await api.post('/pharmacy/inventory', payload);
      }
      setModalOpen(false);
      fetchInventory();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save medicine.');
    }
  };

  const lowStockCount = medicines.filter((m) => m.is_low_stock).length;
  const expiringCount = medicines.filter((m) => m.is_expiring_soon || m.is_expired).length;

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
          <button
            type="button"
            onClick={() => setTab('inventory')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              tab === 'inventory'
                ? 'bg-sky-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Medicine Inventory
          </button>
          {canManage && (
            <button
              type="button"
              onClick={() => setTab('dispense')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                tab === 'dispense'
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Process Prescription
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              if (tab !== 'inventory') {
                setTab('inventory');
                setFilterMode('low_stock');
              } else {
                setFilterMode((prev) => (prev === 'low_stock' ? 'all' : 'low_stock'));
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-medium cursor-pointer transition ${
              filterMode === 'low_stock' ? 'ring-2 ring-amber-400' : ''
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Low Stock: {lowStockCount}
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab !== 'inventory') {
                setTab('inventory');
                setFilterMode('expiring_soon');
              } else {
                setFilterMode((prev) => (prev === 'expiring_soon' ? 'all' : 'expiring_soon'));
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-medium cursor-pointer transition ${
              filterMode === 'expiring_soon' ? 'ring-2 ring-red-400' : ''
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            Expiring / Expired: {expiringCount}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {tab === 'dispense' && canManage ? (
        <ProcessPrescription medicines={medicines} onDispensed={fetchInventory} />
      ) : (
        <>
          {/* Inventory Toolbar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-1 flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search medicine name or batch no..."
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="all">All Medicines</option>
                <option value="low_stock">Low Stock Alerts</option>
                <option value="expiring_soon">Expiring Within 90 Days</option>
              </select>
            </div>

            {canManage && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>Add Medicine</span>
              </button>
            )}
          </div>

          {/* Inventory Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-semibold tracking-wider uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Medicine</th>
                    <th className="px-4 py-3.5">Batch No</th>
                    <th className="px-4 py-3.5">Stock</th>
                    <th className="px-4 py-3.5">Unit Price</th>
                    <th className="px-4 py-3.5">Expiry Date</th>
                    <th className="px-4 py-3.5">Alerts</th>
                    {canManage && <th className="px-4 py-3.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        Loading inventory...
                      </td>
                    </tr>
                  ) : medicines.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No medicines match your criteria.
                      </td>
                    </tr>
                  ) : (
                    medicines.map((med) => (
                      <tr key={med.medicine_id} className="hover:bg-sky-50/40 transition-colors">
                        <td className="px-4 py-3 font-medium text-slate-900 flex items-center gap-2">
                          <Pill className="w-4 h-4 text-teal-600 shrink-0" />
                          <span>{med.name}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {med.batch_no}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">{med.stock_quantity}</span>
                          <span className="text-xs text-slate-400">
                            {' '}
                            (min {med.reorder_level})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {formatCurrency(med.unit_price)}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {String(med.expiry_date).slice(0, 10)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {Boolean(med.is_low_stock) && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                                Low Stock
                              </span>
                            )}
                            {Boolean(med.is_expired) ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                                Expired
                              </span>
                            ) : Boolean(med.is_expiring_soon) ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-200">
                                Expiring Soon
                              </span>
                            ) : null}
                            {!med.is_low_stock && !med.is_expiring_soon && !med.is_expired && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Healthy
                              </span>
                            )}
                          </div>
                        </td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => openEditModal(med)}
                              className="p-1.5 rounded-lg text-sky-600 hover:bg-sky-50"
                              title="Update Medicine"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Add/Edit Medicine Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMed ? `Update Medicine — ${editingMed.name}` : 'Add Medicine to Inventory'}
      >
        <form noValidate onSubmit={handleSaveMed} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Medicine Name *
              </label>
              <input
                type="text"
                required
                value={medForm.name}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, name: e.target.value }));
                  setFieldErrors((p) => ({ ...p, name: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batch No *</label>
              <input
                type="text"
                required
                value={medForm.batch_no}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, batch_no: e.target.value }));
                  setFieldErrors((p) => ({ ...p, batch_no: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.batch_no && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.batch_no}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Stock Quantity *
              </label>
              <input
                type="number"
                min="0"
                required
                value={medForm.stock_quantity}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, stock_quantity: e.target.value }));
                  setFieldErrors((p) => ({ ...p, stock_quantity: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.stock_quantity && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.stock_quantity}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unit Price (Rs.) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={medForm.unit_price}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, unit_price: e.target.value }));
                  setFieldErrors((p) => ({ ...p, unit_price: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.unit_price && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.unit_price}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Expiry Date *
              </label>
              <input
                type="date"
                required
                value={medForm.expiry_date}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, expiry_date: e.target.value }));
                  setFieldErrors((p) => ({ ...p, expiry_date: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.expiry_date && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.expiry_date}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reorder Level *
              </label>
              <input
                type="number"
                min="1"
                required
                value={medForm.reorder_level}
                onChange={(e) => {
                  setMedForm((p) => ({ ...p, reorder_level: e.target.value }));
                  setFieldErrors((p) => ({ ...p, reorder_level: '' }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              {fieldErrors.reorder_level && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.reorder_level}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
            >
              {editingMed ? 'Update Medicine' : 'Add Medicine'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
