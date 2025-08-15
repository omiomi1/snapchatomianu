// Firebase Configuration (Replace with your actual Firebase project config)
// The API Key from the prompt: AIzaSyAO_XMsQO1swlGepGLyxxm52Ava_cOkcxc
const firebaseConfig = {
    apiKey: "AIzaSyAO_XMsQO1swlGepGLyxxm52Ava_cOkcxc",
    authDomain: "omianusnapchat.firebaseapp.com", // Replace with your Firebase project ID
    projectId: "omianusnapchat", // Replace with your Firebase project ID
    storageBucket: "omianusnapchat.appspot.com", // Replace with your Firebase project ID
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID", // Not critical for this app
    appId: "YOUR_APP_ID" // Not critical for this app
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

// Firestore collections
const snapsCollection = db.collection('snaps');
const usersCollection = db.collection('users');

// DOM Elements
const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const signupBtn = document.getElementById('signup-btn');
const loginBtn = document.getElementById('login-btn');
const googleLoginBtn = document.getElementById('google-login-btn');
const authError = document.getElementById('auth-error');
const userDisplayName = document.getElementById('user-display-name');
const logoutBtn = document.getElementById('logout-btn');
const snapInput = document.getElementById('snap-input');
const snapPreviewName = document.getElementById('snap-preview-name');
const uploadSnapBtn = document.getElementById('upload-snap-btn');
const uploadProgressContainer = document.getElementById('upload-progress-container');
const uploadProgressBar = document.getElementById('upload-progress-bar');
const uploadProgressText = document.getElementById('upload-progress-text');
const snapFeed = document.getElementById('snap-feed');
const loadingSnaps = document.getElementById('loading-snaps');
const noSnapsMessage = document.getElementById('no-snaps-message');
const snapModal = document.getElementById('snap-modal');
const modalVideo = document.getElementById('modal-video');
const modalImage = document.getElementById('modal-image');
const modalLoading = document.getElementById('modal-loading');
const timerOverlay = document.getElementById('timer-overlay');
const timerCountdown = document.getElementById('timer-countdown');
const closeModalBtn = document.getElementById('close-modal-btn');
const toastContainer = document.getElementById('toast-container');

let currentSnapFile = null;
let currentModalSnapId = null;
let snapTimerInterval = null;
let snapViewTimeout = null;
let activeSnapListeners = []; // To keep track of listeners to detach later

// --- Utility Functions ---

/**
 * Displays a toast notification.
 * @param {string} message - The message to display.
 * @param {'success'|'error'|'info'} type - Type of toast (success, error, info).
 */
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `p-3 rounded-lg shadow-md text-white text-sm flex items-center gap-2 animate-fadeIn transition-opacity duration-300`;

    let bgColorClass = '';
    let iconSvg = '';

    switch (type) {
        case 'success':
            bgColorClass = 'bg-green-500';
            iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
            break;
        case 'error':
            bgColorClass = 'bg-red-600';
            iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
            break;
        case 'info':
        default:
            bgColorClass = 'bg-blue-500';
            iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
            break;
    }

    toast.classList.add(bgColorClass);
    toast.innerHTML = `${iconSvg}<span>${message}</span>`;
    toastContainer.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('animate-fadeIn');
        toast.classList.add('animate-fadeOut');
        toast.addEventListener('animationend', () => toast.remove());
    }, 3000); // Toast disappears after 3 seconds
}

/**
 * Displays or hides a loading spinner.
 * @param {HTMLElement} element - The element to apply/remove spinner.
 * @param {boolean} show - True to show spinner, false to hide.
 * @param {string} text - Optional text for the spinner.
 */
function toggleLoadingSpinner(element, show, text = '') {
    if (show) {
        element.disabled = true;
        element.innerHTML = `<svg class="animate-spin h-5 w-5 text-white mr-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>${text || 'Loading...'}`;
    } else {
        element.disabled = false;
        // Restore original text based on button ID
        if (element.id === 'signup-btn') element.textContent = 'Sign Up';
        else if (element.id === 'login-btn') element.textContent = 'Login';
        else if (element.id === 'google-login-btn') element.innerHTML = `<svg class="w-5 h-5" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.4H24v7.2h10.5C33.7 30.6 30.7 33 24 33c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.5 0 6.5 1.5 8.7 3.7l5.1-5.1C35.9 3.7 30.3 0 24 0 10.8 0 0 10.8 0 24s10.8 24 24 24c13.2 0 24-10.8 24-24 0-1.7-.2-3.3-.6-4.9z"/><path fill="#FF3D00" d="M6 24c0-2.4.4-4.7 1.1-6.9L2.8 13.3C1.1 16.6 0 20.2 0 24s1.1 7.4 2.8 10.7l4.3-3.8C6.4 28.7 6 26.4 6 24z"/><path fill="#4CAF50" d="M24 48c6.6 0 12-5.4 12-12s-5.4-12-12-12c-3.5 0-6.5 1.5-8.7 3.7l-5.1 5.1C12.1 44.3 17.7 48 24 48z"/><path fill="#1976D2" d="M43.6 20.4H24v7.2h10.5c-1.3 2.9-4.2 5.2-7.5 5.2-4.5 0-8.2-3.7-8.2-8.2s3.7-8.2 8.2-8.2c2.8 0 5.2 1.4 6.7 3.5l5.1-5.1C38.3 8.3 32.4 5 24 5c-6.6 0-12 5.4-12 12s5.4 12 12 12c4.7 0 8.8-2.6 11-6.4z"/></svg>Sign in with Google`;
        else if (element.id === 'upload-snap-btn') element.textContent = 'Upload Snap';
    }
}

// --- UI Management ---

function renderAuthUI() {
    appSection.classList.add('hidden', 'scale-0', 'opacity-0');
    authSection.classList.remove('hidden', 'scale-0', 'opacity-0');
    authSection.classList.add('animate-popIn'); // Add animation
    authError.textContent = ''; // Clear any previous errors
    emailInput.value = '';
    passwordInput.value = '';
}

function renderAppUI(user) {
    authSection.classList.add('hidden', 'scale-0', 'opacity-0');
    appSection.classList.remove('hidden', 'scale-0', 'opacity-0');
    appSection.classList.add('animate-slideUp'); // Add animation
    userDisplayName.textContent = `Hello, ${user.displayName || user.email.split('@')[0]}!`;
    listenForSnaps(); // Start listening for snaps when user logs in
    checkAndCleanExpiredSnaps(); // Start cleanup process
}

// --- Authentication ---

async function registerUser(email, password) {
    toggleLoadingSpinner(signupBtn, true, 'Signing Up...');
    authError.textContent = '';
    try {
        const userCredential = await auth.createUserWithEmailAndPassword(email, password);
        await usersCollection.doc(userCredential.user.uid).set({
            email: userCredential.user.email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
        showToast('Signed up successfully!', 'success');
    } catch (error) {
        authError.textContent = error.message;
        showToast(`Signup failed: ${error.message}`, 'error');
    } finally {
        toggleLoadingSpinner(signupBtn, false);
    }
}

async function loginUser(email, password) {
    toggleLoadingSpinner(loginBtn, true, 'Logging In...');
    authError.textContent = '';
    try {
        await auth.signInWithEmailAndPassword(email, password);
        showToast('Logged in successfully!', 'success');
    } catch (error) {
        authError.textContent = error.message;
        showToast(`Login failed: ${error.message}`, 'error');
    } finally {
        toggleLoadingSpinner(loginBtn, false);
    }
}

async function signInWithGoogle() {
    toggleLoadingSpinner(googleLoginBtn, true, 'Signing In...');
    authError.textContent = '';
    try {
        const provider = new firebase.auth.GoogleAuthProvider();
        const userCredential = await auth.signInWithPopup(provider);
        // Add user to users collection if not exists
        const userRef = usersCollection.doc(userCredential.user.uid);
        await userRef.set({
            email: userCredential.user.email,
            displayName: userCredential.user.displayName,
            photoURL: userCredential.user.photoURL,
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true }); // Use merge to avoid overwriting existing data if user logs in again
        showToast('Signed in with Google successfully!', 'success');
    } catch (error) {
        authError.textContent = error.message;
        showToast(`Google Sign-in failed: ${error.message}`, 'error');
    } finally {
        toggleLoadingSpinner(googleLoginBtn, false);
    }
}

function logoutUser() {
    auth.signOut().then(() => {
        showToast('Logged out successfully!', 'info');
    }).catch((error) => {
        showToast(`Logout failed: ${error.message}`, 'error');
    });
}

// Listen for authentication state changes
auth.onAuthStateChanged((user) => {
    if (user) {
        renderAppUI(user);
    } else {
        renderAuthUI();
        // Detach all active snap listeners when user logs out
        activeSnapListeners.forEach(unsubscribe => unsubscribe());
        activeSnapListeners = [];
        snapFeed.innerHTML = ''; // Clear feed
        loadingSnaps.classList.add('hidden');
        noSnapsMessage.classList.add('hidden');
    }
});

// --- Snap Upload ---

snapInput.addEventListener('change', (event) => {
    currentSnapFile = event.target.files[0];
    if (currentSnapFile) {
        snapPreviewName.textContent = currentSnapFile.name;
        uploadSnapBtn.disabled = false;
        uploadSnapBtn.classList.add('scale-bounce'); // Add visual cue
        uploadSnapBtn.addEventListener('animationend', () => {
            uploadSnapBtn.classList.remove('scale-bounce');
        }, { once: true });
    } else {
        snapPreviewName.textContent = 'No file chosen.';
        uploadSnapBtn.disabled = true;
    }
});

uploadSnapBtn.addEventListener('click', async () => {
    if (!currentSnapFile) {
        showToast('Please select a file to upload.', 'info');
        return;
    }

    const user = auth.currentUser;
    if (!user) {
        showToast('You must be logged in to upload snaps.', 'error');
        return;
    }

    uploadSnapBtn.disabled = true;
    uploadSnapBtn.textContent = 'Uploading...';
    uploadProgressContainer.classList.remove('hidden');

    const fileType = currentSnapFile.type.startsWith('image/') ? 'image' : 'video';
    const fileName = `${Date.now()}_${currentSnapFile.name}`;
    const storageRef = storage.ref(`snaps/${user.uid}/${fileName}`);
    const uploadTask = storageRef.put(currentSnapFile);

    uploadTask.on('state_changed',
        (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            uploadProgressBar.style.width = `${progress}%`;
            uploadProgressText.textContent = `${Math.round(progress)}%`;
            uploadSnapBtn.classList.add('pulse-active'); // Add pulse animation during upload
        },
        (error) => {
            showToast(`Upload failed: ${error.message}`, 'error');
            uploadSnapBtn.disabled = false;
            uploadSnapBtn.textContent = 'Upload Snap';
            uploadProgressContainer.classList.add('hidden');
            uploadSnapBtn.classList.remove('pulse-active');
        },
        async () => {
            try {
                const downloadURL = await storageRef.getDownloadURL();
                await snapsCollection.add({
                    userId: user.uid,
                    userName: user.displayName || user.email.split('@')[0],
                    mediaUrl: downloadURL,
                    mediaType: fileType,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    firstViewedAt: null, // Timestamp when snap is first globally viewed
                    viewCount: 0, // Number of times it has been opened
                    status: 'active' // 'active', 'opened', 'expired'
                });
                showToast('Snap uploaded successfully!', 'success');
                snapInput.value = ''; // Clear file input
                snapPreviewName.textContent = 'No file chosen.';
                currentSnapFile = null;
            } catch (error) {
                showToast(`Failed to save snap data: ${error.message}`, 'error');
            } finally {
                uploadSnapBtn.disabled = true;
                uploadSnapBtn.textContent = 'Upload Snap';
                uploadProgressContainer.classList.add('hidden');
                uploadProgressBar.style.width = '0%';
                uploadProgressText.textContent = '0%';
                uploadSnapBtn.classList.remove('pulse-active');
            }
        }
    );
});

// --- Snap Feed & Viewing ---

/**
 * Renders a single snap card in the feed.
 * @param {Object} snap - Snap data from Firestore.
 * @param {string} snap.id - Snap document ID.
 * @param {string} snap.mediaUrl - URL of the media.
 * @param {string} snap.mediaType - 'image' or 'video'.
 * @param {string} snap.userName - Uploader's name.
 * @param {firebase.firestore.Timestamp} snap.createdAt - Creation timestamp.
 */
function renderSnapCard(snap) {
    const card = document.createElement('div');
    card.id = `snap-${snap.id}`;
    card.className = 'snap-card bg-gradient-to-br from-purple-700 to-indigo-800 rounded-xl shadow-lg overflow-hidden cursor-pointer flex flex-col items-center p-3 animate-fadeIn';
    card.setAttribute('data-snap-id', snap.id);

    let mediaElement;
    if (snap.mediaType === 'video') {
        mediaElement = `<video src="${snap.mediaUrl}" class="snap-card-media" preload="metadata" muted playsinline></video>`;
    } else {
        mediaElement = `<img src="${snap.mediaUrl}" alt="Snap by ${snap.userName}" class="snap-card-media object-cover" loading="lazy">`;
    }

    const timeAgo = snap.createdAt ? getTimeAgo(snap.createdAt.toDate()) : 'just now';

    card.innerHTML = `
        <div class="w-full h-48 mb-3 bg-gray-900 rounded-lg flex items-center justify-center overflow-hidden">
            ${mediaElement}
        </div>
        <div class="flex flex-col w-full text-center">
            <span class="text-sm font-semibold text-snapYellow">@${snap.userName}</span>
            <span class="text-xs text-white/70 mt-1">${timeAgo}</span>
        </div>
    `;

    card.addEventListener('click', () => openSnapModal(snap));
    return card;
}

/**
 * Listens for real-time updates to snaps.
 */
function listenForSnaps() {
    // Clear previous listeners to prevent duplicates on re-login
    activeSnapListeners.forEach(unsubscribe => unsubscribe());
    activeSnapListeners = [];

    snapFeed.innerHTML = ''; // Clear feed before loading
    loadingSnaps.classList.remove('hidden');
    noSnapsMessage.classList.add('hidden');

    const unsubscribe = snapsCollection.orderBy('createdAt', 'desc').onSnapshot(snapshot => {
        loadingSnaps.classList.add('hidden');
        if (snapshot.empty) {
            noSnapsMessage.classList.remove('hidden');
            return;
        }

        noSnapsMessage.classList.add('hidden');
        snapshot.docChanges().forEach(change => {
            const snap = { id: change.doc.id, ...change.doc.data() };
            const existingCard = document.getElementById(`snap-${snap.id}`);

            // Only display snaps that are 'active' or 'opened' (not 'expired' or pending deletion)
            if (snap.status === 'expired') {
                if (existingCard) existingCard.remove();
                return;
            }

            if (change.type === 'added' && !existingCard) {
                // Check if snap has expired client-side
                const snapDisplayTime = snap.firstViewedAt ? snap.firstViewedAt.toDate().getTime() + 10000 : null;
                if (snapDisplayTime && Date.now() > snapDisplayTime) {
                    // This snap should be expired, but hasn't been deleted yet. Don't show it.
                    // This also acts as a failsafe for cleaning up stale snaps.
                    deleteSnap(snap.id, snap.mediaUrl);
                    return;
                }

                const card = renderSnapCard(snap);
                snapFeed.prepend(card); // Add new snaps to the top
            } else if (change.type === 'modified') {
                if (existingCard) {
                    const updatedCard = renderSnapCard(snap); // Re-render to update details like timeAgo
                    existingCard.replaceWith(updatedCard);
                }
            } else if (change.type === 'removed') {
                if (existingCard) {
                    existingCard.classList.remove('animate-fadeIn'); // Remove fade-in class
                    existingCard.classList.add('animate-fadeOut'); // Add fade-out animation
                    existingCard.addEventListener('animationend', () => existingCard.remove());
                }
            }
        });

        // Ensure proper ordering and removal of elements
        const orderedSnaps = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(snap => snap.status !== 'expired') // Filter out expired ones here too
            .sort((a, b) => (b.createdAt?.toDate().getTime() || 0) - (a.createdAt?.toDate().getTime() || 0));

        // Re-render feed completely if ordering becomes an issue with prepending
        // For simplicity, sticking to prepending and letting modifications update
        // If complex reordering is needed, clear and append all:
        // snapFeed.innerHTML = '';
        // orderedSnaps.forEach(snap => snapFeed.appendChild(renderSnapCard(snap)));
        
        if (snapFeed.children.length === 0) {
            noSnapsMessage.classList.remove('hidden');
        } else {
            noSnapsMessage.classList.add('hidden');
        }

    }, (error) => {
        showToast(`Error listening to snaps: ${error.message}`, 'error');
        loadingSnaps.classList.add('hidden');
    });

    activeSnapListeners.push(unsubscribe); // Store unsubscribe function
}


async function openSnapModal(snap) {
    currentModalSnapId = snap.id;
    modalLoading.classList.remove('hidden');
    snapModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Prevent scrolling body

    modalVideo.classList.add('hidden');
    modalImage.classList.add('hidden');

    try {
        // Update firstViewedAt and viewCount if this is the first view by ANYONE
        // This makes the 10-second timer global, not per-user-view.
        // This is a pragmatic simplification for a static site without Cloud Functions.
        if (!snap.firstViewedAt) {
            await snapsCollection.doc(snap.id).update({
                firstViewedAt: firebase.firestore.FieldValue.serverTimestamp(),
                viewCount: firebase.firestore.FieldValue.increment(1),
                status: 'opened'
            });
            // Update local snap object immediately for current session
            snap.firstViewedAt = new Date(); // Approximate, actual timestamp is server-side
            snap.viewCount = (snap.viewCount || 0) + 1;
        } else {
             // If already viewed by someone, just increment viewCount
            await snapsCollection.doc(snap.id).update({
                viewCount: firebase.firestore.FieldValue.increment(1)
            });
            snap.viewCount = (snap.viewCount || 0) + 1;
        }

        // Display media
        if (snap.mediaType === 'video') {
            modalVideo.src = snap.mediaUrl;
            modalVideo.classList.remove('hidden');
            modalVideo.load(); // Load video metadata
            await new Promise(resolve => modalVideo.onloadedmetadata = resolve); // Wait for metadata to load
            modalLoading.classList.add('hidden');
            modalVideo.play();
        } else {
            modalImage.src = snap.mediaUrl;
            modalImage.classList.remove('hidden');
            await new Promise((resolve, reject) => {
                modalImage.onload = resolve;
                modalImage.onerror = reject;
            });
            modalLoading.classList.add('hidden');
        }

        // Start timer
        startSnapTimer(snap.id, snap.firstViewedAt ? snap.firstViewedAt.toDate().getTime() : Date.now()); // Pass actual firstViewedAt or current time

    } catch (error) {
        showToast(`Failed to load snap or update view status: ${error.message}`, 'error');
        closeSnapModal();
    }
}

function startSnapTimer(snapId, firstViewedMs) {
    // Clear any existing timer for safety
    clearInterval(snapTimerInterval);
    clearTimeout(snapViewTimeout);

    let timeLeft = 10; // Default 10 seconds
    const globalExpiryTime = firstViewedMs + (10 * 1000); // 10 seconds from when it was first viewed globally

    // Calculate remaining time relative to now
    const now = Date.now();
    if (globalExpiryTime > now) {
        timeLeft = Math.ceil((globalExpiryTime - now) / 1000);
    } else {
        // If it's already past its global expiry, delete it immediately and close
        timerCountdown.textContent = '0';
        deleteSnap(snapId, null); // Call delete, URL will be fetched if needed
        closeSnapModal();
        return;
    }

    timerCountdown.textContent = timeLeft;
    timerOverlay.classList.remove('hidden'); // Ensure timer is visible

    snapTimerInterval = setInterval(() => {
        timeLeft--;
        timerCountdown.textContent = timeLeft;

        if (timeLeft <= 0) {
            clearInterval(snapTimerInterval);
            timerCountdown.textContent = '0';
            closeSnapModal();
            // Trigger deletion
            deleteSnap(snapId, null); // URL will be fetched within deleteSnap if needed
        }
    }, 1000);

    // Also set a timeout for the actual modal closing after 10 seconds from its first global view
    snapViewTimeout = setTimeout(() => {
        closeSnapModal();
        clearInterval(snapTimerInterval); // Ensure interval is cleared
    }, Math.max(0, globalExpiryTime - now)); // Ensures it's at least 0
}


function closeSnapModal() {
    snapModal.classList.add('hidden');
    modalVideo.pause();
    modalVideo.currentTime = 0;
    modalVideo.src = ''; // Clear source to free memory
    modalImage.src = ''; // Clear source
    modalLoading.classList.add('hidden');
    timerOverlay.classList.add('hidden');
    clearInterval(snapTimerInterval);
    clearTimeout(snapViewTimeout);
    currentModalSnapId = null;
    document.body.style.overflow = ''; // Restore body scrolling
}

// --- Snap Deletion ---

/**
 * Deletes a snap from Firestore and Storage.
 * This function will be triggered by any client that observes a snap has passed its firstViewedAt + 10s.
 * NOTE: For a robust, guaranteed deletion process, Firebase Cloud Functions are highly recommended
 * to run server-side cleanup tasks reliably without relying on client-side execution.
 * This client-side implementation is a best effort for a "static" site.
 */
async function deleteSnap(snapId, mediaUrl = null) {
    if (!snapId) return;

    try {
        const snapDocRef = snapsCollection.doc(snapId);
        let snapData;

        // If mediaUrl is not provided, fetch the document to get it
        if (!mediaUrl) {
            const doc = await snapDocRef.get();
            if (doc.exists) {
                snapData = doc.data();
                mediaUrl = snapData.mediaUrl;
            } else {
                console.warn(`Attempted to delete snap ${snapId} but document not found.`);
                return; // Document already gone, nothing to do
            }
        }

        // First, delete from Firestore (this will trigger real-time update and remove from feed)
        await snapDocRef.update({ status: 'expired' }); // Mark as expired first

        // Then, delete the file from Firebase Storage
        if (mediaUrl) {
            const fileRef = storage.refFromURL(mediaUrl);
            await fileRef.delete();
            console.log(`Deleted snap media from storage: ${mediaUrl}`);
        }
        
        await snapDocRef.delete(); // Finally, delete the document
        showToast('Snap expired and deleted!', 'info');
        console.log(`Deleted snap ${snapId} from Firestore.`);

    } catch (error) {
        // Handle errors like permission denied or file not found (if already deleted by another client)
        if (error.code === 'storage/object-not-found' || error.code === 'firestore/not-found') {
            console.warn(`Snap ${snapId} or its media was already deleted.`);
            // Ensure Firestore document is removed if storage was deleted first
            try {
                await snapsCollection.doc(snapId).delete();
            } catch (firestoreError) {
                console.error(`Error ensuring Firestore doc deletion for ${snapId}:`, firestoreError);
            }
        } else {
            showToast(`Error deleting snap: ${error.message}`, 'error');
            console.error(`Error deleting snap ${snapId}:`, error);
        }
    }
}

/**
 * Periodically checks for and initiates deletion of expired snaps.
 * This is a client-side polling mechanism.
 */
let cleanupInterval = null;
function checkAndCleanExpiredSnaps() {
    // Clear any previous interval to prevent duplicates
    if (cleanupInterval) {
        clearInterval(cleanupInterval);
    }

    cleanupInterval = setInterval(async () => {
        try {
            const querySnapshot = await snapsCollection
                .where('status', '==', 'opened') // Only check snaps that have been opened
                .get();

            querySnapshot.forEach(doc => {
                const snap = { id: doc.id, ...doc.data() };
                if (snap.firstViewedAt) {
                    const expiryTime = snap.firstViewedAt.toDate().getTime() + 10 * 1000; // 10 seconds after first view
                    if (Date.now() > expiryTime) {
                        deleteSnap(snap.id, snap.mediaUrl);
                    }
                }
            });
        } catch (error) {
            console.error('Error during expired snap cleanup:', error);
        }
    }, 5000); // Check every 5 seconds
}


// --- Helper for Time Display ---
function getTimeAgo(date) {
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";
    return Math.floor(seconds) + " seconds ago";
}

// --- Event Listeners ---
signupBtn.addEventListener('click', () => registerUser(emailInput.value, passwordInput.value));
loginBtn.addEventListener('click', () => loginUser(emailInput.value, passwordInput.value));
googleLoginBtn.addEventListener('click', signInWithGoogle);
logoutBtn.addEventListener('click', logoutUser);
closeModalBtn.addEventListener('click', closeSnapModal);

// Close modal on escape key
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !snapModal.classList.contains('hidden')) {
        closeSnapModal();
    }
});

// Initial check for auth state when script loads
auth.onAuthStateChanged((user) => {
    if (user) {
        renderAppUI(user);
    } else {
        renderAuthUI();
    }
});

// IMPORTANT: Manual user ID 'omkaranu0307' with password 'omianu07' needs to be created
// in your Firebase Authentication console for direct email/password login testing.
// Google login will create users automatically.