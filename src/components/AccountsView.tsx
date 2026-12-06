import React, { useState } from 'react';
import { Account, CustomService, PlatformType, Provider, Sale, InternetPaymentStatus, InternetPlanType } from '../types';
import { notifyToast, requestConfirmation } from '../lib/feedback';
import { PLATFORMS, getPlatformConfig, formatMoney, formatDateSpanish } from '../lib/utils';
import {
  Tv,
  PlusCircle,
  Eye,
  EyeOff,
  Copy,
  Check,
  Edit2,
  Trash2,
  Search,
  KeyRound,
  ShieldCheck,
  UserCheck,
  AlertCircle,
  Truck,
  User,
} from 'lucide-react';

interface AccountsViewProps {
  accounts: Account[];
  providers: Provider[];
  sales?: Sale[];
  customServices?: CustomService[];
  currency?: string;
  onSaveAccount: (account: Partial<Account>) => void;
  onDeleteAccount: (id: string) => Promise<void>;
  onManageProviders?: () => void;
  onManageServices?: () => void;
  onAddCustomService?: (service: { name: string; color: string; defaultProfiles: number; iconName: string; category: 'streaming' | 'tv_digital' | 'internet' | 'other' }) => Promise<void>;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  accounts,
  providers,
  sales = [],
  customServices = [],
  currency = 'USD',
  onSaveAccount,
  onDeleteAccount,
  onManageProviders,
  onManageServices,
  onAddCustomService,
}) => {
  const [selectedPlatform, setSelectedPlatform] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Partial<Account> | null>(null);

  // Form Fields
  const [formPlatform, setFormPlatform] = useState<PlatformType>('Netflix');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formMasterPin, setFormMasterPin] = useState('');
  const [formProviderId, setFormProviderId] = useState('');
  const [formCost, setFormCost] = useState<number>(10);
  const [formIsFullAccount, setFormIsFullAccount] = useState(false);
  const [formTotalProfiles, setFormTotalProfiles] = useState(5);
  const [formRenewalDate, setFormRenewalDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [formNotes, setFormNotes] = useState('');
  const [internetCustomerName, setInternetCustomerName] = useState('');
  const [internetWhatsapp, setInternetWhatsapp] = useState('');
  const [internetSubscriptionDays, setInternetSubscriptionDays] = useState(30);
  const [internetAppName, setInternetAppName] = useState('');
  const [internetServerType, setInternetServerType] = useState('');
  const [internetPlanType, setInternetPlanType] = useState<InternetPlanType>('prepago');
  const [internetCompany, setInternetCompany] = useState('');
  const [internetPaymentStatus, setInternetPaymentStatus] = useState<InternetPaymentStatus>('unpaid');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showAddService, setShowAddService] = useState(false);
  const [platformBeforeAddService, setPlatformBeforeAddService] = useState<PlatformType>('Netflix');
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState<'streaming' | 'tv_digital' | 'internet' | 'other'>('streaming');
  const [savingService, setSavingService] = useState(false);
  const [serviceSaveError, setServiceSaveError] = useState('');
  const [customProfiles, setCustomProfiles] = useState<{ profileName: string; pin: string }[]>([
    { profileName: 'Perfil 1', pin: '1010' },
    { profileName: 'Perfil 2', pin: '2020' },
    { profileName: 'Perfil 3', pin: '3030' },
    { profileName: 'Perfil 4', pin: '4040' },
    { profileName: 'Perfil 5', pin: '5050' },
  ]);

  const togglePasswordVisibility = (id: string) => {
    setShowPasswordMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    notifyToast({ message: id.startsWith('pass_') ? 'Contraseña copiada.' : 'Dato copiado al portapapeles.', kind: 'success' });
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenAddModal = () => {
    setEditingAccount(null);
    setSaveError('');
    setShowAddService(false);
    setNewServiceName('');
    setServiceSaveError('');
    setFormPlatform('Netflix');
    setFormEmail('');
    setFormPassword('');
    setFormMasterPin('');
    setFormProviderId(providers[0]?.id || '');
    setFormCost(10);
    setFormIsFullAccount(false);
    setFormTotalProfiles(5);
    setFormRenewalDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setFormNotes('');
    setInternetCustomerName(''); setInternetWhatsapp(''); setInternetSubscriptionDays(30);
    setInternetAppName(''); setInternetServerType(''); setInternetPlanType('prepago');
    setInternetCompany(''); setInternetPaymentStatus('unpaid');
    setCustomProfiles(
      Array.from({ length: 5 }, (_, i) => ({
        profileName: `Perfil ${i + 1}`,
        pin: `${(i + 1) * 1111}`.slice(0, 4),
      }))
    );
    setModalOpen(true);
  };

  const setInternetDuration = (days: number) => {
    const normalized = Math.min(3650, Math.max(1, Math.floor(days) || 1));
    setInternetSubscriptionDays(normalized);
    const end = new Date(); end.setDate(end.getDate() + normalized);
    setFormRenewalDate(end.toISOString().split('T')[0]);
  };

  const handlePlatformChange = (plat: PlatformType) => {
    setFormPlatform(plat);
    if (!editingAccount) {
      setFormIsFullAccount(plat === 'Internet');
      const conf = getPlatformConfig(plat, customServices);
      const defaultCount = plat === 'Internet' ? 1 : conf.defaultProfiles || 4;
      setFormTotalProfiles(defaultCount);
      setCustomProfiles(
        plat === 'Internet' ? [] : Array.from({ length: defaultCount }, (_, i) => ({
          profileName: `Perfil ${i + 1}`,
          pin: `${(i + 1) * 1111}`.slice(0, 4),
        }))
      );
    }
  };

  const handleOpenEditModal = (acc: Account) => {
    setEditingAccount(acc);
    setSaveError('');
    setShowAddService(false);
    setNewServiceName('');
    setServiceSaveError('');
    setFormPlatform(acc.platform);
    setFormEmail(acc.internetDetails?.username || acc.accountEmail);
    setFormPassword(acc.accountPassword);
    setFormMasterPin(acc.masterPin || '');
    setFormProviderId(acc.providerId || '');
    setFormCost(acc.cost || 0);
    setFormIsFullAccount(acc.isFullAccount || false);
    setFormTotalProfiles(acc.totalProfiles || 5);
    setFormRenewalDate((acc.internetDetails?.expiresAt || acc.renewalDate || '').split('T')[0]);
    setFormNotes(acc.notes || '');
    setInternetCustomerName(acc.internetDetails?.customerName || '');
    setInternetWhatsapp(acc.internetDetails?.whatsapp || '');
    setInternetSubscriptionDays(acc.internetDetails?.subscriptionDays || 30);
    setInternetAppName(acc.internetDetails?.appName || '');
    setInternetServerType(acc.internetDetails?.serverType || '');
    setInternetPlanType(acc.internetDetails?.planType || 'prepago');
    setInternetCompany(acc.internetDetails?.company || '');
    setInternetPaymentStatus(acc.internetDetails?.paymentStatus || 'unpaid');
    setCustomProfiles(
      acc.profiles && acc.profiles.length > 0
        ? acc.profiles.map((p) => ({ profileName: p.profileName, pin: p.pin || '' }))
        : Array.from({ length: acc.totalProfiles || 5 }, (_, i) => ({
            profileName: `Perfil ${i + 1}`,
            pin: '0000',
          }))
    );
    setModalOpen(true);
  };

  const handleTotalProfilesChange = (count: number) => {
    setFormTotalProfiles(count);
    const newProfiles = [...customProfiles];
    if (count > newProfiles.length) {
      for (let i = newProfiles.length; i < count; i++) {
        newProfiles.push({ profileName: `Perfil ${i + 1}`, pin: `${(i + 1) * 1000}`.slice(0, 4) });
      }
    } else {
      newProfiles.splice(count);
    }
    setCustomProfiles(newProfiles);
  };

  const openAddService = () => {
    if (formPlatform !== ('__add_custom_service__' as PlatformType)) setPlatformBeforeAddService(formPlatform);
    setFormPlatform('__add_custom_service__' as PlatformType);
    setShowAddService(true);
    setServiceSaveError('');
    setNewServiceName('');
  };

  const handleAddServiceFromAccount = async () => {
    const name = newServiceName.trim();
    if (!name) {
      setServiceSaveError('Escribí el nombre del servicio.');
      return;
    }

    const existingPlatform = Object.keys(PLATFORMS).find((platform) => platform.toLowerCase() === name.toLowerCase());
    const existingCustom = customServices.find((service) => service.name.trim().toLowerCase() === name.toLowerCase());
    if (existingPlatform || existingCustom) {
      const existingName = existingPlatform || existingCustom!.name;
      handlePlatformChange(existingName as PlatformType);
      setShowAddService(false);
      setNewServiceName('');
      setServiceSaveError('');
      return;
    }

    if (!onAddCustomService) {
      setServiceSaveError('No se pudo conectar con el catálogo de servicios.');
      return;
    }

    setSavingService(true);
    setServiceSaveError('');
    try {
      const colors = { streaming: '#6366F1', tv_digital: '#0891B2', internet: '#22C55E', other: '#6B7280' };
      await onAddCustomService({
        name,
        category: newServiceCategory,
        color: colors[newServiceCategory],
        defaultProfiles: 4,
        iconName: 'Tv',
      });
      handlePlatformChange(name as PlatformType);
      setShowAddService(false);
      setNewServiceName('');
      setServiceSaveError('');
    } catch (error) {
      setServiceSaveError(error instanceof Error ? error.message : 'No se pudo agregar el servicio.');
    } finally {
      setSavingService(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showAddService || formPlatform === 'Otro') {
      setShowAddService(true);
      setServiceSaveError('Escribí y agregá el nombre del servicio antes de guardar la cuenta.');
      return;
    }

    const providerObj = providers.find((p) => p.id === formProviderId);

    let profilesData = [];
    if (!formIsFullAccount) {
      profilesData = customProfiles.map((cp, idx) => {
        const existingProf = editingAccount?.profiles?.[idx];
        return {
          id: existingProf?.id || `prof_${Date.now()}_${idx}`,
          profileName: cp.profileName || `Perfil ${idx + 1}`,
          pin: cp.pin || '',
          status: existingProf?.status || 'available',
          currentSaleId: existingProf?.currentSaleId,
        };
      });
    } else {
      profilesData = [
        {
          id: editingAccount?.profiles?.[0]?.id || `prof_full_${Date.now()}`,
          profileName: 'Cuenta Completa',
          pin: formMasterPin || '',
          status: (editingAccount?.isFullAccountSold ? 'sold' : 'available') as any,
        },
      ];
    }

    const payload: Partial<Account> = {
      id: editingAccount?.id,
      platform: formPlatform,
      customPlatformName: !PLATFORMS[formPlatform] ? String(formPlatform) : '',
      accountEmail: formEmail,
      accountPassword: formPassword,
      masterPin: formMasterPin,
      providerId: formProviderId || '',
      providerName: providerObj?.name || 'Sin proveedor asignado',
      cost: formPlatform === 'Internet' ? 0 : Number(formCost) || 0,
      totalProfiles: formIsFullAccount ? 1 : Number(formTotalProfiles),
      isFullAccount: formIsFullAccount,
      renewalDate: new Date(formRenewalDate).toISOString(),
      notes: formNotes,
      ...(formPlatform === 'Internet' ? { internetDetails: { customerName: internetCustomerName.trim(), username: formEmail.trim(), expiresAt: new Date(formRenewalDate).toISOString(), whatsapp: internetWhatsapp.trim(), subscriptionDays: internetSubscriptionDays, appName: internetAppName.trim(), serverType: internetServerType.trim(), planType: internetPlanType, company: internetCompany.trim(), paymentStatus: internetPaymentStatus } } : {}),
      profiles: profilesData as any,
    };

    setSaving(true); setSaveError('');
    Promise.resolve(onSaveAccount(payload)).then(() => setModalOpen(false)).catch((error) => { setSaveError(error instanceof Error ? error.message : 'No se pudo guardar la cuenta. Revisá los datos e intentá de nuevo.'); }).finally(() => setSaving(false));
  };

  // Filtering
  const filteredAccounts = accounts.filter((acc) => {
    const matchesPlat = selectedPlatform === 'ALL' || acc.platform === selectedPlatform;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      acc.accountEmail.toLowerCase().includes(q) ||
      (acc.providerName && acc.providerName.toLowerCase().includes(q)) ||
      (acc.notes && acc.notes.toLowerCase().includes(q)) ||
      (acc.internetDetails?.customerName && acc.internetDetails.customerName.toLowerCase().includes(q)) ||
      (acc.internetDetails?.whatsapp && acc.internetDetails.whatsapp.toLowerCase().includes(q)) ||
      (acc.internetDetails?.appName && acc.internetDetails.appName.toLowerCase().includes(q)) ||
      (acc.internetDetails?.company && acc.internetDetails.company.toLowerCase().includes(q));
    return matchesPlat && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-zinc-900/60 border border-zinc-800 p-5 rounded-2xl">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            Inventario de Cuentas Maestras y Pantallas
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Administra cuentas de origen, proveedores, costos de compra, claves y PINs asignados.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {onManageProviders && <button onClick={onManageProviders} className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold text-xs flex items-center gap-2 border border-zinc-700"><Truck className="w-4 h-4" /> Agregar / ver proveedores</button>}
          {onManageServices && <button onClick={onManageServices} className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold text-xs flex items-center gap-2 border border-zinc-700"><PlusCircle className="w-4 h-4" /> Agregar plataforma / servicio</button>}
        </div>
        <button
          onClick={handleOpenAddModal}
          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs flex items-center gap-2 shadow-lg shadow-red-600/20 transition active:scale-95 shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          + Agregar Nueva Cuenta
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por usuario/correo, proveedor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
          />
        </div>

        {/* Platform tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            onClick={() => setSelectedPlatform('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
              selectedPlatform === 'ALL'
                ? 'bg-zinc-200 text-zinc-950 font-bold'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
          >
            Todas ({accounts.length})
          </button>

          {Array.from(new Set([...Object.keys(PLATFORMS), ...customServices.map((service) => service.name)])).map((pKey) => {
            const count = accounts.filter((a) => a.platform === pKey).length;
            if (count === 0) return null;
            return (
              <button
                key={pKey}
                onClick={() => setSelectedPlatform(pKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                  selectedPlatform === pKey
                    ? 'bg-red-600 text-white font-bold'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800'
                }`}
              >
                {pKey} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Accounts List */}
      {filteredAccounts.length === 0 ? (
        <div className="p-12 text-center bg-zinc-900/40 border border-zinc-800 rounded-2xl">
          <Tv className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
          <p className="text-zinc-300 font-semibold text-sm">No se encontraron cuentas maestras</p>
          <p className="text-zinc-500 text-xs mt-1">
            Haz clic en "+ Agregar Nueva Cuenta" para registrar tu primera cuenta con su proveedor.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAccounts.map((acc) => {
            const platformConf = getPlatformConfig(acc.platform, customServices);
            const isPasswordVisible = !!showPasswordMap[acc.id];

            let soldProfiles = 0;
            if (acc.isFullAccount) {
              soldProfiles = acc.isFullAccountSold ? 1 : 0;
            } else if (acc.profiles) {
              soldProfiles = acc.profiles.filter((p) => p.status === 'sold').length;
            }
            const freeProfiles = acc.totalProfiles - soldProfiles;

            return (
              <div
                key={acc.id}
                className="bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700/80 rounded-2xl p-5 space-y-4 transition shadow-md"
              >
                {/* Account Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${platformConf.badgeBg}`}>
                      {acc.platform}
                    </span>
                    {acc.isFullAccount ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        CUENTA COMPLETA
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {acc.totalProfiles} Pantallas
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditModal(acc)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
                      title="Editar cuenta"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (await requestConfirmation({ title: 'Eliminar cuenta', message: '¿Querés eliminar esta cuenta del inventario? Esta acción no se puede deshacer.', confirmLabel: 'Eliminar cuenta', danger: true })) { try { await onDeleteAccount(acc.id); } catch { /* La app ya muestra el error. */ } }
                      }}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800 transition"
                      title="Eliminar cuenta"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Account Credentials Card */}
                <div className="bg-zinc-950/80 p-3.5 rounded-xl border border-zinc-800/80 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-medium">{acc.platform === 'Internet' ? 'Usuario de acceso:' : 'Correo de Acceso:'}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-mono font-semibold">{acc.accountEmail}</span>
                      <button
                        onClick={() => copyToClipboard(acc.accountEmail, `email_${acc.id}`)}
                        className="text-zinc-400 hover:text-white"
                        title={acc.platform === 'Internet' ? 'Copiar usuario' : 'Copiar correo'}
                      >
                        {copiedId === `email_${acc.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 font-medium">Contraseña:</span>
                    <div className="flex items-center gap-2">
                      <span className="text-white font-mono font-semibold">
                        {isPasswordVisible ? acc.accountPassword : '••••••••••••'}
                      </span>
                      <button
                        onClick={() => togglePasswordVisibility(acc.id)}
                        className="text-zinc-400 hover:text-white"
                        title="Mostrar/ocultar clave"
                      >
                        {isPasswordVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => copyToClipboard(acc.accountPassword, `pass_${acc.id}`)}
                        className="text-zinc-400 hover:text-white"
                        title="Copiar clave"
                      >
                        {copiedId === `pass_${acc.id}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {acc.masterPin && (
                    <div className="flex items-center justify-between border-t border-zinc-800/60 pt-1.5">
                      <span className="text-zinc-500 font-medium">Master PIN / Clave Maestra:</span>
                      <span className="text-amber-400 font-mono font-bold">{acc.masterPin}</span>
                    </div>
                  )}
                </div>

                {acc.platform === 'Internet' && acc.internetDetails && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2"><span className="font-bold text-emerald-200">Internet · {acc.internetDetails.customerName || 'Sin nombre'}</span><span className={`rounded-md px-2 py-1 text-[10px] font-bold ${{paid:'bg-emerald-500/15 text-emerald-200',owes:'bg-red-500/15 text-red-200',partial:'bg-amber-500/15 text-amber-200',unpaid:'bg-red-500/15 text-red-200'}[acc.internetDetails.paymentStatus]}`}>{({paid:'Pagó',owes:'Debe',partial:'Pago parcial',unpaid:'No pagó'} as Record<string,string>)[acc.internetDetails.paymentStatus]}</span></div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-zinc-300">
                      <span>WhatsApp: {acc.internetDetails.whatsapp || '—'}</span><span>App: {acc.internetDetails.appName || '—'}</span>
                      <span>Servidor: {acc.internetDetails.serverType || '—'}</span><span>Modalidad: {acc.internetDetails.planType === 'abono' ? 'Abono' : 'Prepago'}</span>
                      <span>Empresa: {acc.internetDetails.company || '—'}</span><span>Suscripción: {acc.internetDetails.subscriptionDays} días</span><span>Vence: {formatDateSpanish(acc.internetDetails.expiresAt || acc.renewalDate)}</span>
                    </div>
                    {acc.notes && <p className="border-t border-emerald-500/15 pt-2 text-zinc-400">Observaciones: {acc.notes}</p>}
                  </div>
                )}

                {/* Account Details & Provider */}
                <div className="grid grid-cols-2 gap-2 text-xs bg-zinc-900/50 p-2.5 rounded-xl border border-zinc-800/50">
                  <div>
                    <p className="text-zinc-500">Proveedor:</p>
                    <p className="font-semibold text-zinc-200 truncate flex items-center gap-1 mt-0.5">
                      <Truck className="w-3 h-3 text-indigo-400" />
                      {acc.providerName || 'Sin especificar'}
                    </p>
                  </div>

                  <div>
                    <p className="text-zinc-500">Costo de Compra:</p>
                    <p className="font-bold text-emerald-400 mt-0.5">{formatMoney(acc.cost)}</p>
                  </div>

                  <div>
                    <p className="text-zinc-500">{acc.platform === 'Internet' ? 'Vencimiento:' : 'Renovación Proveedor:'}</p>
                    <p className="font-medium text-zinc-300 mt-0.5">{formatDateSpanish(acc.renewalDate)}</p>
                  </div>

                  <div>
                    <p className="text-zinc-500">Estado de Stock:</p>
                    <p className="font-semibold text-white mt-0.5">
                      {freeProfiles > 0 ? (
                        <span className="text-emerald-400 font-bold">{freeProfiles} Libres</span>
                      ) : (
                        <span className="text-amber-400 font-bold">Agotada / Vendida</span>
                      )}
                    </p>
                  </div>

                  {acc.isFullAccount && acc.isFullAccountSold && (() => {
                    const fullSale = sales.find((s) => s.accountId === acc.id);
                    return fullSale ? (
                      <div className="col-span-2 border-t border-zinc-800/60 pt-2 mt-1">
                        <p className="text-zinc-500">Cliente Asignado (Cuenta Completa):</p>
                        <p className="font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                          <User className="w-3.5 h-3.5 text-emerald-400" />
                          {fullSale.customerName} ({fullSale.customerPhone})
                        </p>
                      </div>
                    ) : null;
                  })()}
                </div>

                {/* Profiles Breakdown */}
                {!acc.isFullAccount && acc.profiles && (
                  <div>
                    <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                      Perfiles / Pantallas Asignadas ({soldProfiles}/{acc.totalProfiles} vendidas)
                    </p>

                    <div className="space-y-1.5">
                      {acc.profiles.map((prof, idx) => {
                        const assignedSale = sales.find(
                          (s) => s.accountId === acc.id && (s.profileId === prof.id || s.profileName === prof.profileName)
                        );

                        return (
                          <div
                            key={prof.id || idx}
                            className="flex flex-col sm:flex-row sm:items-center justify-between bg-zinc-950/60 px-3 py-2 rounded-lg text-xs border border-zinc-800/60 gap-1.5"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  prof.status === 'sold' ? 'bg-red-500' : 'bg-emerald-500'
                                }`}
                              />
                              <span className="font-medium text-zinc-200">{prof.profileName}</span>

                              {prof.status === 'sold' && assignedSale && (
                                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md flex items-center gap-1 ml-1">
                                  <User className="w-3 h-3" />
                                  {assignedSale.customerName}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 self-end sm:self-auto">
                              {prof.pin && (
                                <span className="text-zinc-400 font-mono text-[11px] bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">
                                  PIN: <strong className="text-white">{prof.pin}</strong>
                                </span>
                              )}

                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                  prof.status === 'sold'
                                    ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                                    : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                }`}
                              >
                                {prof.status === 'sold' ? 'Ocupado' : 'Disponible'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm">
          <div className="flex min-h-full items-start justify-center p-3 sm:items-center sm:p-6">
          <div className="my-1 max-h-[calc(100dvh-1.5rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:my-4 sm:max-h-[calc(100dvh-3rem)] sm:p-6 space-y-5 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="font-bold text-lg text-white">
                {editingAccount ? 'Editar Cuenta Maestro' : 'Agregar cuenta o perfiles al inventario'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-zinc-400 hover:text-white text-lg">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Platform & Account Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-200 font-bold mb-1">Plataforma / Servicio *</label>
                  <select
                    value={formPlatform}
                    onChange={(e) => {
                      if (e.target.value === '__add_custom_service__') {
                        openAddService();
                      } else {
                        setShowAddService(false);
                        setServiceSaveError('');
                        handlePlatformChange(e.target.value as PlatformType);
                      }
                    }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white font-semibold focus:outline-none focus:border-red-500"
                  >
                    <optgroup label="Streaming y plataformas">
                      {Array.from(new Set(['Netflix', 'Disney+', 'Max', 'Prime Video', 'Paramount+', 'Apple TV+', 'Crunchyroll', 'Spotify', 'YouTube Premium', 'Pluto TV', ...customServices.filter((service) => service.category === 'streaming').map((service) => service.name)])).map((p) => <option key={p} value={p}>{p}</option>)}
                    </optgroup>
                    <optgroup label="TV digital / televisión">
                      {Array.from(new Set(['IPTV / Magis', 'DGO', 'Flow', 'Telecentro Play', 'Claro video', 'Movistar TV', 'TV Digital', ...customServices.filter((service) => service.category === 'tv_digital').map((service) => service.name)])).map((p) => <option key={p} value={p}>{p}</option>)}
                    </optgroup>
                    <optgroup label="Internet">
                      {customServices.filter((service) => service.category === 'internet').map((service) => <option key={service.id} value={service.name}>{service.name}</option>)}
                    </optgroup>
                    <optgroup label="Otros servicios">
                      {Array.from(new Set(['Canva Pro', ...customServices.filter((service) => !service.category || service.category === 'other').map((service) => service.name)])).map((p) => <option key={p} value={p}>{p}</option>)}
                      <option value="__add_custom_service__">Otro · escribir nombre y agregar…</option>
                    </optgroup>
                  </select>

                  <div className="mt-2 rounded-xl border border-zinc-800 bg-zinc-950/70 p-3">
                    <p className="mb-2 text-[11px] font-semibold text-zinc-400">Accesos rápidos</p>
                    <div className="flex flex-wrap gap-2">
                      {['Internet', 'Netflix', 'Disney+', 'Max', 'Prime Video', 'Paramount+', 'Apple TV+', 'Spotify', 'YouTube Premium', 'Crunchyroll', 'Flow', 'DGO', 'IPTV / Magis'].map((platform) => (
                        <button
                          key={platform}
                          type="button"
                          aria-pressed={formPlatform === platform}
                          onClick={() => { setShowAddService(false); handlePlatformChange(platform as PlatformType); }}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${formPlatform === platform ? 'border-red-500 bg-red-500/15 text-white' : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'}`}
                        >
                          {platform}
                        </button>
                      ))}
                      {customServices.map((service) => (
                        <button
                          key={`custom-${service.id}`}
                          type="button"
                          aria-pressed={formPlatform === service.name}
                          onClick={() => { setShowAddService(false); handlePlatformChange(service.name as PlatformType); }}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${formPlatform === service.name ? 'border-red-500 bg-red-500/15 text-white' : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 hover:text-white'}`}
                        >
                          {service.name}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={openAddService}
                        className="rounded-lg border border-dashed border-purple-500/70 bg-purple-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-purple-200 hover:bg-purple-500/20"
                      >
                        + Otros
                      </button>
                    </div>
                    <p className="mt-2 text-[10px] text-zinc-500">Elegí un acceso rápido o usá la lista completa de plataformas de arriba.</p>
                  </div>

                  {showAddService && (
                    <div className="mt-2 space-y-2 rounded-xl border border-purple-500/30 bg-purple-500/5 p-3">
                      <p className="text-xs font-bold text-purple-200">Agregar servicio al catálogo</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
                        <input
                          autoFocus
                          type="text"
                          value={newServiceName}
                          onChange={(e) => setNewServiceName(e.target.value)}
                          placeholder="Nombre del servicio, por ejemplo Netflix"
                          aria-label="Nombre del nuevo servicio"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                        />
                        <select
                          value={newServiceCategory}
                          onChange={(e) => setNewServiceCategory(e.target.value as typeof newServiceCategory)}
                          aria-label="Categoría del nuevo servicio"
                          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                        >
                          <option value="streaming">Streaming</option>
                          <option value="tv_digital">TV digital</option>
                          <option value="internet">Internet</option>
                          <option value="other">Otros</option>
                        </select>
                      </div>
                      {serviceSaveError && <p role="alert" className="text-[11px] text-red-300">{serviceSaveError}</p>}
                      <div className="flex justify-end gap-2">
                        <button type="button" onClick={() => { setShowAddService(false); setFormPlatform(platformBeforeAddService); setServiceSaveError(''); }} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-[11px] text-zinc-300 hover:text-white">Cancelar</button>
                        <button type="button" onClick={handleAddServiceFromAccount} disabled={savingService || !newServiceName.trim()} className="rounded-lg bg-purple-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-purple-500 disabled:opacity-50">{savingService ? 'Guardando…' : 'Agregar y seleccionar'}</button>
                      </div>
                    </div>
                  )}
                </div>

                {formPlatform !== 'Internet' && <div>
                  <label className="block text-zinc-400 font-medium mb-1">Proveedor (Origen) *</label>
                  <select
                    value={formProviderId}
                    onChange={(e) => setFormProviderId(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="">Sin proveedor / agregarlo después</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.paymentMethod})
                      </option>
                    ))}
                  </select>
                  {providers.length === 0 && <p className="text-amber-300 text-[11px] mt-1">Todavía no cargaste proveedores. Podés crear la cuenta ahora y vincular el proveedor después.</p>}
                </div>}
              </div>

              {/* Account Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 font-medium mb-1">{formPlatform === 'Internet' ? 'Usuario de acceso *' : 'Correo de Acceso *'}</label>
                  <input
                    type={formPlatform === 'Internet' ? 'text' : 'email'}
                    required
                    placeholder={formPlatform === 'Internet' ? 'Usuario SSH del cliente' : 'ej. netflix.cuenta@gmail.com'}
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-zinc-400 font-medium mb-1">Contraseña *</label>
                  <input
                    type="text"
                    required
                    placeholder="Clave de la cuenta"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                </div>
              </div>

              {formPlatform === 'Internet' && (
                <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/10 p-4 space-y-3">
                  <h4 className="font-bold text-emerald-200">Ficha de Internet</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div><label className="mb-1 block text-zinc-300">Nombre del cliente *</label><input required value={internetCustomerName} onChange={e=>setInternetCustomerName(e.target.value)} placeholder="Nombre y apellido" className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /></div>
                    <div><label className="mb-1 block text-zinc-300">WhatsApp</label><input type="tel" value={internetWhatsapp} onChange={e=>setInternetWhatsapp(e.target.value)} placeholder="Ej. 549..." className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /></div>
                    <div><label className="mb-1 block text-zinc-300">Duración de la suscripción</label><select value={[7,15,30,60,90].includes(internetSubscriptionDays) ? String(internetSubscriptionDays) : 'custom'} onChange={e=>e.target.value==='custom'?setInternetDuration(45):setInternetDuration(Number(e.target.value))} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white"><option value="7">1 semana (7 días)</option><option value="15">15 días</option><option value="30">30 días</option><option value="60">60 días</option><option value="90">90 días</option><option value="custom">Otra duración…</option></select></div>
                    <div><label className="mb-1 block text-zinc-300">Días (editable)</label><input type="number" min="1" max="3650" value={internetSubscriptionDays} onChange={e=>setInternetDuration(Number(e.target.value))} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /></div>
                    <div><label className="mb-1 block text-zinc-300">App que usa</label><input value={internetAppName} onChange={e=>setInternetAppName(e.target.value)} placeholder="Tienda SSH, HTTP Custom…" className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /></div>
                    <div><label className="mb-1 block text-zinc-300">Tipo de servidor</label><input value={internetServerType} onChange={e=>setInternetServerType(e.target.value)} placeholder="SSH, SSL, Payload…" className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /></div>
                    <div><label className="mb-1 block text-zinc-300">Modalidad</label><select value={internetPlanType} onChange={e=>setInternetPlanType(e.target.value as InternetPlanType)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white"><option value="prepago">Prepago</option><option value="abono">Abono</option></select></div>
                    <div><label className="mb-1 block text-zinc-300">Empresa</label><input list="internet-company-options" value={internetCompany} onChange={e=>setInternetCompany(e.target.value)} placeholder="Claro, Personal, Movistar, Tuenti…" className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white" /><datalist id="internet-company-options"><option value="Claro"/><option value="Personal"/><option value="Movistar"/><option value="Tuenti"/><option value="Otra"/></datalist></div>
                    <div><label className="mb-1 block text-zinc-300">Estado del pago</label><select value={internetPaymentStatus} onChange={e=>setInternetPaymentStatus(e.target.value as InternetPaymentStatus)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-white"><option value="paid">Pagó</option><option value="owes">Debe</option><option value="partial">Pagó la mitad / parcial</option><option value="unpaid">No pagó</option></select></div>
                  </div>
                </section>
              )}

              {/* Master PIN & Cost */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {formPlatform !== 'Internet' && <div>
                  <label className="block text-zinc-400 font-medium mb-1">PIN Maestro / Hogar</label>
                  <input
                    type="text"
                    placeholder="ej. 9988"
                    value={formMasterPin}
                    onChange={(e) => setFormMasterPin(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                </div>}

                {formPlatform !== 'Internet' && <div>
                  <label className="block text-zinc-400 font-medium mb-1">Costo de Compra ($ USD) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formCost}
                    onChange={(e) => setFormCost(parseFloat(e.target.value) || 0)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-emerald-400 font-bold focus:outline-none focus:border-red-500"
                  />
                </div>}

                <div>
                  <label className="block text-zinc-400 font-medium mb-1">{formPlatform === 'Internet' ? 'Fecha de vencimiento *' : 'Fecha Renovación Proveedor'}</label>
                  <input
                    type="date"
                    required
                    value={formRenewalDate}
                    onChange={(e) => setFormRenewalDate(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              {/* Choose account or standalone screens explicitly */}
              {formPlatform !== 'Internet' && <fieldset className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3">
                <legend className="px-1 font-bold text-white">¿Qué querés cargar?</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    aria-pressed={formIsFullAccount}
                    onClick={() => setFormIsFullAccount(true)}
                    className={`rounded-xl border p-3 text-left transition ${formIsFullAccount ? 'border-red-500 bg-red-500/10' : 'border-zinc-700 bg-zinc-900 hover:border-zinc-500'}`}
                  >
                    <span className="block font-bold text-white">Cuenta completa</span>
                    <span className="mt-1 block text-[11px] text-zinc-400">Se administra y vende como una sola cuenta.</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={!formIsFullAccount}
                    onClick={() => setFormIsFullAccount(false)}
                    className={`rounded-xl border p-3 text-left transition ${!formIsFullAccount ? 'border-red-500 bg-red-500/10' : 'border-zinc-700 bg-zinc-900 hover:border-zinc-500'}`}
                  >
                    <span className="block font-bold text-white">Perfiles / pantallas</span>
                    <span className="mt-1 block text-[11px] text-zinc-400">Elegí cuántas pantallas disponibles querés cargar.</span>
                  </button>
                </div>
              </fieldset>}

              {/* Profiles & PIN Configuration */}
              {formPlatform !== 'Internet' && !formIsFullAccount && (
                <div className="space-y-3 bg-zinc-950/50 p-3.5 rounded-xl border border-zinc-800">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <label className="font-bold text-zinc-200">Pantallas para esta cuenta</label>
                    <select
                      value={formTotalProfiles}
                      onChange={(e) => handleTotalProfilesChange(parseInt(e.target.value))}
                      className="bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1 text-white font-bold"
                    >
                      {Array.from({ length: 50 }, (_, i) => i + 1).map((num) => (
                        <option key={num} value={num}>
                          {num} Perfiles / pantallas
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {customProfiles.map((cp, idx) => (
                      <div key={idx} className="flex items-center gap-2 bg-zinc-900 p-2 rounded-lg border border-zinc-800">
                        <input
                          type="text"
                          placeholder={`Perfil ${idx + 1}`}
                          value={cp.profileName}
                          onChange={(e) => {
                            const newP = [...customProfiles];
                            newP[idx].profileName = e.target.value;
                            setCustomProfiles(newP);
                          }}
                          className="w-2/3 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-white text-xs font-medium"
                        />
                        <input
                          type="text"
                          placeholder="PIN"
                          value={cp.pin}
                          onChange={(e) => {
                            const newP = [...customProfiles];
                            newP[idx].pin = e.target.value;
                            setCustomProfiles(newP);
                          }}
                          className="w-1/3 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-amber-400 font-mono text-xs text-center"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {saveError && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-300">{saveError}</p>}
              {providers.length === 0 && <p className="text-zinc-400">Podés guardar la cuenta sin proveedor y asignarlo más adelante.</p>}

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold shadow-lg shadow-red-600/20 disabled:opacity-60"
                >
                  {saving ? 'Guardando…' : 'Guardar Cuenta'}
                </button>
              </div>
            </form>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
