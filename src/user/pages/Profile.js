import React, { useContext, useState, useRef, useEffect } from 'react';
import { DataContext } from '../contexts/DataContext';
import { ChangeNameModal, ChangeEmailModal, ChangePhoneModal, KycModal } from '../components/Modals';
import { uploadProfileAvatar } from '../../api';

const Profile = () => {
    const { userSettingsState, currentUser, updateCurrentUser, refreshSession } = useContext(DataContext);
    useEffect(() => { if (refreshSession && !currentUser?.impersonated) refreshSession(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
    const [activeModal, setActiveModal] = useState(null);
    const [avatarUploading, setAvatarUploading] = useState(false);
    const [avatarError, setAvatarError] = useState('');
    const fileInputRef = useRef(null);

    const { name, email } = userSettingsState;

    const phone = currentUser?.phone || '';

    const getInitials = (n) => {
        if (!n) return '?';
        return n.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    };

    const avatarUrl = currentUser?.avatarUrl || null;

    const kycStatus = currentUser?.kycStatus || 'Not Submitted';
    const kycBadgeClass = kycStatus === 'Verified' ? 'active' : (kycStatus === 'Pending' || kycStatus === 'Under Review') ? 'pending' : 'inactive';


    const userId = currentUser?.id ? `#${currentUser.id.slice(-5).toUpperCase()}` : '#—';

    const handleAvatarClick = () => {
        setAvatarError('');
        fileInputRef.current?.click();
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setAvatarError('');
        setAvatarUploading(true);
        try {
            const newUrl = await uploadProfileAvatar(file);
            if (newUrl) {
                updateCurrentUser({ avatarUrl: newUrl + '?t=' + Date.now() });
            }
        } catch (err) {
            setAvatarError(err?.message || 'Failed to upload photo. Please try again.');
        } finally {
            setAvatarUploading(false);
        }
    };

    return (
        <div id="profile-page" className="page-content active">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="table-container p-6 lg:col-span-full">
                    <div className="text-center mb-6">
                        <div className="relative w-32 h-32 mx-auto mb-4">
                            <div
                                id="profile-avatar-container"
                                className="w-full h-full bg-gray-800 rounded-full flex items-center justify-center overflow-hidden cursor-pointer"
                                onClick={handleAvatarClick}
                                title="Click to change profile photo"
                                style={{ position: 'relative' }}
                            >
                                {avatarUrl ? (
                                    <img
                                        src={avatarUrl}
                                        alt="Profile"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                                        onError={(e) => { e.target.style.display = 'none'; }}
                                    />
                                ) : (
                                    <span className="text-4xl font-bold" id="profile-avatar-initials">{getInitials(name)}</span>
                                )}
                                {/* Upload overlay */}
                                <div style={{
                                    position: 'absolute', inset: 0, borderRadius: '50%',
                                    background: 'rgba(0,0,0,0.45)',
                                    display: 'flex', flexDirection: 'column',
                                    alignItems: 'center', justifyContent: 'center',
                                    opacity: 0, transition: 'opacity 0.2s',
                                    pointerEvents: 'none',
                                }} className="avatar-upload-overlay">
                                    <i className="fas fa-camera" style={{ fontSize: 22, color: '#fff', marginBottom: 4 }}></i>
                                    <span style={{ fontSize: 11, color: '#fff', fontWeight: 600 }}>Change Photo</span>
                                </div>
                                {avatarUploading && (
                                    <div style={{
                                        position: 'absolute', inset: 0, borderRadius: '50%',
                                        background: 'rgba(0,0,0,0.6)',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    }}>
                                        <i className="fas fa-spinner fa-spin" style={{ fontSize: 24, color: '#F0B90B' }}></i>
                                    </div>
                                )}
                            </div>
                            {/* Camera badge */}
                            <button
                                onClick={handleAvatarClick}
                                title="Change profile photo"
                                style={{
                                    position: 'absolute', bottom: 4, right: 4,
                                    width: 32, height: 32, borderRadius: '50%',
                                    background: '#F0B90B', border: '2px solid #1E2026',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
                                }}
                                disabled={avatarUploading}
                            >
                                <i className="fas fa-camera" style={{ fontSize: 13, color: '#1E2026' }}></i>
                            </button>
                        </div>
                        {avatarError && (
                            <div style={{ color: '#F6465D', fontSize: 12, marginBottom: 8 }}>
                                <i className="fas fa-exclamation-circle" style={{ marginRight: 4 }}></i>{avatarError}
                            </div>
                        )}
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            style={{ display: 'none' }}
                            onChange={handleAvatarChange}
                        />
                        <h2 className="text-xl font-bold mb-1" id="profile-full-name">{name || '—'}</h2>
                    </div>
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-800 rounded-lg">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-sm text-text-secondary">Full Name</div>
                                    <div className="font-semibold" id="profile-display-name">{name || '—'}</div>
                                </div>
                                <button
                                    className="btn-action btn-secondary ml-auto"
                                    id="change-name-btn"
                                    style={{ padding: '8px 16px', fontSize: '0.875rem', borderRadius: '8px', flex: '0 0 auto' }}
                                    onClick={() => setActiveModal('change-name-modal')}
                                >
                                    Change
                                </button>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-800 rounded-lg">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-sm text-text-secondary">Email Address</div>
                                    <div className="font-semibold" id="profile-display-email">{email || '—'}</div>
                                </div>
                                <button
                                    className="btn-action btn-secondary ml-auto"
                                    id="change-email-btn"
                                    style={{ padding: '8px 16px', fontSize: '0.875rem', borderRadius: '8px', flex: '0 0 auto' }}
                                    onClick={() => setActiveModal('change-email-modal')}
                                >
                                    Change
                                </button>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-800 rounded-lg">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-sm text-text-secondary">Phone Number</div>
                                    <div className="font-semibold" id="profile-display-phone">{phone || '—'}</div>
                                </div>
                                <button
                                    className="btn-action btn-secondary ml-auto"
                                    id="change-phone-btn"
                                    style={{ padding: '8px 16px', fontSize: '0.875rem', borderRadius: '8px', flex: '0 0 auto' }}
                                    onClick={() => setActiveModal('change-phone-modal')}
                                >
                                    {phone ? 'Change' : 'Add'}
                                </button>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-800 rounded-lg">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="text-sm text-text-secondary">KYC Status</div>
                                    <div className={`status-badge ${kycBadgeClass} inline-block mt-1`}>{kycStatus}</div>
                                </div>
                                <button
                                    id="start-kyc-btn"
                                    className="btn-action ml-auto"
                                    style={{ padding: '8px 16px', fontSize: '0.875rem', borderRadius: '8px', flex: '0 0 auto' }}
                                    onClick={() => setActiveModal('kyc-modal')}
                                >
                                    {kycStatus === 'Verified' ? 'View' : 'Submit KYC'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <ChangeNameModal activeModal={activeModal} setActiveModal={setActiveModal} />
            <ChangeEmailModal activeModal={activeModal} setActiveModal={setActiveModal} />
            <ChangePhoneModal activeModal={activeModal} setActiveModal={setActiveModal} />
            <KycModal activeModal={activeModal} setActiveModal={setActiveModal} />

            <style>{`
                #profile-avatar-container:hover .avatar-upload-overlay {
                    opacity: 1;
                }
            `}</style>
        </div>
    );
};

export default Profile;
