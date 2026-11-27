import { useMemo, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import {
  AddCertificationModal,
  AssignShiftModal,
  InvoiceModal,
  LogLeaveModal,
  OfficerFormModal,
  RenewSiaModal,
  ShiftDetailModal,
} from './components/Modals';
import { OfficerProfileView } from './components/OfficerProfileView';
import { OperationsModuleView } from './components/OperationsModuleView';
import { RosterView } from './components/RosterView';
import { Sidebar } from './components/Sidebar';
import { StaffDirectoryView } from './components/StaffDirectoryView';
import { Topbar } from './components/Topbar';
import {
  INITIAL_ATTENDANCE,
  INITIAL_CLIENTS,
  INITIAL_COMPLAINTS,
  INITIAL_CONTRACTS,
  INITIAL_DUTY_PATTERNS,
  INITIAL_EXTRA_COVER,
  INITIAL_INCIDENTS,
  INITIAL_INVOICES,
  INITIAL_LEAVES,
  INITIAL_OFFICERS,
  INITIAL_SHIFTS,
  TODAY_ISO,
} from './data/seedData';
import type {
  AttentionItem,
  Certification,
  ExtraCoverRequest,
  InvoiceAlert,
  LeaveRecord,
  NavSection,
  Officer,
  OperationalNote,
  RosterShift,
  SiaSector,
} from './types/security';
import { computeAttentionItems } from './utils/operations';

export default function App() {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(INITIAL_OFFICERS[0].id);
  const [rosterSiteFilter, setRosterSiteFilter] = useState<string>('ALL');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [officers, setOfficers] = useState<Officer[]>(INITIAL_OFFICERS);
  const [shifts, setShifts] = useState<RosterShift[]>(INITIAL_SHIFTS);
  const [leaves, setLeaves] = useState<LeaveRecord[]>(INITIAL_LEAVES);
  const [incidents, setIncidents] = useState(INITIAL_INCIDENTS);
  const [extraCover, setExtraCover] = useState(INITIAL_EXTRA_COVER);
  const [invoices, setInvoices] = useState<InvoiceAlert[]>(INITIAL_INVOICES);

  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modal state
  const [assignShiftModal, setAssignShiftModal] = useState<{
    officerId?: string | null;
    date?: string;
    site?: string;
    editingShift?: RosterShift | null;
    extraCoverId?: string;
  } | null>(null);
  const [detailShift, setDetailShift] = useState<RosterShift | null>(null);
  const [renewSiaOfficer, setRenewSiaOfficer] = useState<Officer | null>(null);
  const [officerFormModal, setOfficerFormModal] = useState<{
    editingOfficer?: Officer | null;
  } | null>(null);
  const [certOfficer, setCertOfficer] = useState<Officer | null>(null);
  const [logLeaveOfficerId, setLogLeaveOfficerId] = useState<string | undefined>(undefined);
  const [showLogLeaveModal, setShowLogLeaveModal] = useState(false);
  const [reviewInvoice, setReviewInvoice] = useState<InvoiceAlert | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    window.clearTimeout((notify as unknown as { _t?: number })._t);
    (notify as unknown as { _t?: number })._t = window.setTimeout(() => {
      setToastMsg(null);
    }, 3000);
  };

  const attentionItems = useMemo(
    () => computeAttentionItems(officers, shifts, invoices, TODAY_ISO),
    [officers, shifts, invoices]
  );

  const openShiftCount = useMemo(
    () => shifts.filter((s) => s.status === 'Open').length,
    [shifts]
  );

  const selectedOfficer =
    officers.find((o) => o.id === selectedOfficerId) ?? officers[0];

  const handleOpenOfficerProfile = (officerId: string) => {
    setSelectedOfficerId(officerId);
    setSection('officer-profile');
  };

  const handleOpenRosterSite = (site: string) => {
    setRosterSiteFilter(site);
    setSection('roster');
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const handleSaveShift = (shiftData: Omit<RosterShift, 'id'>, existingId?: string) => {
    if (existingId) {
      setShifts((prev) =>
        prev.map((s) => (s.id === existingId ? { ...shiftData, id: existingId } : s))
      );
      notify(`Updated shift at ${shiftData.site}`);
    } else {
      const newShift: RosterShift = {
        ...shiftData,
        id: `sh-${Date.now()}`,
      };
      setShifts((prev) => [...prev, newShift]);

      if (assignShiftModal?.extraCoverId && shiftData.officerId) {
        setExtraCover((prev) =>
          prev.map((ec) =>
            ec.id === assignShiftModal.extraCoverId
              ? { ...ec, status: 'Filled', assignedOfficerId: shiftData.officerId }
              : ec
          )
        );
      }
      notify(`Shift assigned at ${shiftData.site}`);
    }
    setAssignShiftModal(null);
  };

  const handleDeleteShift = (shiftId: string) => {
    setShifts((prev) => prev.filter((s) => s.id !== shiftId));
    setDetailShift(null);
    notify('Shift removed from roster');
  };

  const handleSaveSia = (sia: Officer['sia'], activateOfficer: boolean) => {
    if (!renewSiaOfficer) return;
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === renewSiaOfficer.id
          ? {
              ...o,
              sia,
              status: activateOfficer ? 'Active' : o.status,
              vettingStatus: 'BS 7858 Cleared',
            }
          : o
      )
    );
    notify(`SIA licence updated for ${renewSiaOfficer.name}`);
    setRenewSiaOfficer(null);
  };

  const handleSaveOfficer = (
    data: {
      name: string;
      role: string;
      primarySite: string;
      phone: string;
      email: string;
      payRate: number;
      status: 'Active' | 'Inactive';
      siaNumber: string;
      siaSector: SiaSector;
      siaExpiry: string;
    },
    existingId?: string
  ) => {
    if (existingId) {
      setOfficers((prev) =>
        prev.map((o) =>
          o.id === existingId
            ? {
                ...o,
                name: data.name,
                role: data.role,
                primarySite: data.primarySite,
                phone: data.phone,
                email: data.email,
                payRate: data.payRate,
                status: data.status,
                sia: {
                  ...o.sia,
                  licenceNumber: data.siaNumber,
                  sector: data.siaSector,
                  expiryDate: data.siaExpiry,
                },
              }
            : o
        )
      );
      notify(`Profile updated for ${data.name}`);
    } else {
      const nextNum = 1056 + officers.length;
      const newOfficer: Officer = {
        id: `off-${Date.now()}`,
        employeeCode: `AHS-${nextNum}`,
        name: data.name,
        role: data.role,
        status: data.status,
        primarySite: data.primarySite,
        phone: data.phone,
        email: data.email,
        payRate: data.payRate,
        joinedDate: TODAY_ISO,
        emergencyContact: {
          name: 'To be confirmed',
          relation: 'Next of kin',
          phone: data.phone,
        },
        sia: {
          licenceNumber: data.siaNumber,
          sector: data.siaSector,
          issueDate: TODAY_ISO,
          expiryDate: data.siaExpiry,
        },
        vettingStatus: 'BS 7858 Cleared',
        rightToWork: 'Verified (UK/Settled)',
        uniformIssued: ['High-Vis Jacket', 'ID Badge'],
        punctualityRate: 100,
        hoursLast30Days: 0,
        certifications: [],
        notes: [],
      };
      setOfficers((prev) => [newOfficer, ...prev]);
      setSelectedOfficerId(newOfficer.id);
      setSection('officer-profile');
      notify(`Added officer ${newOfficer.name}`);
    }
    setOfficerFormModal(null);
  };

  const handleAddCertification = (cert: Omit<Certification, 'id'>) => {
    if (!certOfficer) return;
    const newCert: Certification = { ...cert, id: `cert-${Date.now()}` };
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === certOfficer.id
          ? { ...o, certifications: [...o.certifications, newCert] }
          : o
      )
    );
    notify(`Certification added for ${certOfficer.name}`);
    setCertOfficer(null);
  };

  const handleAddNote = (
    officerId: string,
    note: Omit<OperationalNote, 'id' | 'createdAt'>
  ) => {
    const newNote: OperationalNote = {
      ...note,
      id: `note-${Date.now()}`,
      createdAt: TODAY_ISO,
    };
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === officerId ? { ...o, notes: [newNote, ...o.notes] } : o
      )
    );
    notify('Operational note added');
  };

  const handleSaveLeave = (leave: Omit<LeaveRecord, 'id'>) => {
    setLeaves((prev) => [...prev, { ...leave, id: `lv-${Date.now()}` }]);
    setShowLogLeaveModal(false);
    notify('Leave record saved');
  };

  const handleReviewAttention = (item: AttentionItem) => {
    if (item.kind === 'sia' && item.officerId) {
      handleOpenOfficerProfile(item.officerId);
    } else if (item.kind === 'open-shift' && item.shiftId) {
      const target = shifts.find((s) => s.id === item.shiftId);
      setSection('roster');
      if (target) {
        setAssignShiftModal({ editingShift: target });
      }
    } else if (item.kind === 'invoice' && item.invoiceId) {
      const inv = invoices.find((i) => i.id === item.invoiceId);
      if (inv) setReviewInvoice(inv);
    }
  };

  const handleMarkInvoicePaid = (invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: 'Paid' } : inv))
    );
    setReviewInvoice(null);
    notify('Invoice marked as paid');
  };

  const handleAssignExtraCover = (req: ExtraCoverRequest) => {
    setAssignShiftModal({
      date: req.date,
      site: req.site,
      extraCoverId: req.id,
    });
  };

  const handleToggleIncidentStatus = (incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? { ...inc, status: inc.status === 'Open' ? 'Closed' : 'Open' }
          : inc
      )
    );
  };

  return (
    <div className="min-h-screen flex bg-[#f1f5f9] text-[#0f172a]">
      <Sidebar
        activeSection={section}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        openShiftCount={openShiftCount}
        onNavigate={(next) => {
          if (next === 'roster') setRosterSiteFilter('ALL');
          setSection(next);
        }}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          officers={officers}
          clients={INITIAL_CLIENTS}
          incidents={incidents}
          onToggleSidebar={handleToggleSidebar}
          onSelectOfficer={handleOpenOfficerProfile}
          onOpenRosterSite={handleOpenRosterSite}
          onOpenIncidents={() => setSection('incident')}
        />

        <main className="flex-1 p-4 sm:p-6">
          {section === 'dashboard' && (
            <DashboardView
              officers={officers}
              clients={INITIAL_CLIENTS}
              shifts={shifts}
              leaves={leaves}
              incidents={incidents}
              complaints={INITIAL_COMPLAINTS}
              contracts={INITIAL_CONTRACTS}
              attentionItems={attentionItems}
              onNavigate={(next) => setSection(next)}
              onSelectOfficer={handleOpenOfficerProfile}
              onSelectShift={(shift) => setDetailShift(shift)}
              onReviewAttention={handleReviewAttention}
            />
          )}

          {section === 'roster' && (
            <RosterView
              key={rosterSiteFilter}
              officers={officers}
              shifts={shifts}
              leaves={leaves}
              initialSiteFilter={rosterSiteFilter}
              onSelectOfficer={handleOpenOfficerProfile}
              onSelectShift={(shift) => setDetailShift(shift)}
              onCreateShift={(prefill) =>
                setAssignShiftModal({
                  officerId: prefill?.officerId,
                  date: prefill?.date,
                  site: prefill?.site,
                })
              }
            />
          )}

          {section === 'staff' && (
            <StaffDirectoryView
              officers={officers}
              onSelectOfficer={handleOpenOfficerProfile}
              onAddOfficer={() => setOfficerFormModal({ editingOfficer: null })}
            />
          )}

          {section === 'officer-profile' && selectedOfficer && (
            <OfficerProfileView
              officer={selectedOfficer}
              allOfficers={officers}
              shifts={shifts}
              attendance={INITIAL_ATTENDANCE}
              leaves={leaves}
              incidents={incidents}
              complaints={INITIAL_COMPLAINTS}
              onBack={() => setSection('staff')}
              onSelectOfficer={handleOpenOfficerProfile}
              onEditProfile={(off) => setOfficerFormModal({ editingOfficer: off })}
              onRenewSia={(off) => setRenewSiaOfficer(off)}
              onAddCertification={(off) => setCertOfficer(off)}
              onAssignShift={(offId) =>
                setAssignShiftModal({
                  officerId: offId,
                  date: TODAY_ISO,
                  site: selectedOfficer.primarySite,
                })
              }
              onSelectShift={(shift) => setDetailShift(shift)}
              onLogLeave={(offId) => {
                setLogLeaveOfficerId(offId);
                setShowLogLeaveModal(true);
              }}
              onAddNote={handleAddNote}
            />
          )}

          {(section === 'attendance' ||
            section === 'extra' ||
            section === 'leave' ||
            section === 'incident' ||
            section === 'complainant' ||
            section === 'duty') && (
            <OperationsModuleView
              module={section}
              officers={officers}
              attendance={INITIAL_ATTENDANCE}
              extraCover={extraCover}
              leaves={leaves}
              incidents={incidents}
              complaints={INITIAL_COMPLAINTS}
              dutyPatterns={INITIAL_DUTY_PATTERNS}
              onSelectOfficer={handleOpenOfficerProfile}
              onLogLeave={() => {
                setLogLeaveOfficerId(undefined);
                setShowLogLeaveModal(true);
              }}
              onAssignExtraCover={handleAssignExtraCover}
              onToggleIncidentStatus={handleToggleIncidentStatus}
            />
          )}
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500">
          <span>Copyright 2026 © AHS Security Ltd. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSection('dashboard')}
              className="hover:text-slate-800"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setSection('roster')}
              className="hover:text-slate-800"
            >
              Roster
            </button>
            <button
              type="button"
              onClick={() => setSection('staff')}
              className="hover:text-slate-800"
            >
              Staff Directory
            </button>
          </div>
        </footer>
      </div>

      {/* Modals */}
      {assignShiftModal && (
        <AssignShiftModal
          officers={officers}
          shifts={shifts}
          leaves={leaves}
          initialOfficerId={assignShiftModal.officerId}
          initialDate={assignShiftModal.date}
          initialSite={assignShiftModal.site}
          editingShift={assignShiftModal.editingShift}
          onClose={() => setAssignShiftModal(null)}
          onSave={handleSaveShift}
        />
      )}

      {detailShift && (
        <ShiftDetailModal
          shift={detailShift}
          officer={
            detailShift.officerId
              ? officers.find((o) => o.id === detailShift.officerId)
              : undefined
          }
          onClose={() => setDetailShift(null)}
          onEdit={(s) => {
            setDetailShift(null);
            setAssignShiftModal({ editingShift: s });
          }}
          onDelete={handleDeleteShift}
          onOpenOfficerProfile={handleOpenOfficerProfile}
        />
      )}

      {renewSiaOfficer && (
        <RenewSiaModal
          officer={renewSiaOfficer}
          onClose={() => setRenewSiaOfficer(null)}
          onSave={handleSaveSia}
        />
      )}

      {officerFormModal && (
        <OfficerFormModal
          editingOfficer={officerFormModal.editingOfficer}
          onClose={() => setOfficerFormModal(null)}
          onSave={handleSaveOfficer}
        />
      )}

      {certOfficer && (
        <AddCertificationModal
          officerName={certOfficer.name}
          onClose={() => setCertOfficer(null)}
          onSave={handleAddCertification}
        />
      )}

      {showLogLeaveModal && (
        <LogLeaveModal
          officers={officers}
          initialOfficerId={logLeaveOfficerId}
          onClose={() => setShowLogLeaveModal(false)}
          onSave={handleSaveLeave}
        />
      )}

      {reviewInvoice && (
        <InvoiceModal
          invoice={reviewInvoice}
          onClose={() => setReviewInvoice(null)}
          onMarkPaid={handleMarkInvoicePaid}
        />
      )}

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0a1628] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
