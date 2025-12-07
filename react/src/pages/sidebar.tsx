/**
 * Sidebar Component
 * -----------------------------------------------------
 * Renders the main sidebar and navigation bars for the application.
 * Displays header and footer bars with navigation buttons for notifications, tasks, books, and profile.
 * Shows notification badge if there are unread notifications.
 * Provides access to the checklist, Mikrahot book, professional book, and unit feed.
 * Shows different buttons based on user role (admin, commander, or soldier).
 * Supports launching the onboarding tour and navigating to various pages.
 * Handles button clicks via callback props passed from the parent.
 */

import React from "react";
import { FaUser, FaHome, FaUsers, FaBell, FaBook, FaBriefcase, FaBars, FaQuestionCircle, FaShareAlt } from "react-icons/fa";
import "../styles/sidebar.css";

// Props for the Sidebar component
interface SidebarProps {
  displayName?: string;
  onLogout?: () => void;
  onShowProfile: () => void;
  onGoHome?: () => void;
  onShowUnitProfiles?: () => void;
  onShowNotifications?: () => void;
  notificationCount?: number;
  onShowBookPage?: () => void;
  onShowProfessionalBookPage?: () => void;
  isAdmin?: boolean;
  isCommander?: boolean;
  onShowChecklist?: () => void;
  /** Button to start Joyride onboarding tour */
  onStartTour?: () => void;
  /** Button to open unit feed */
  onShowFeedPage?: () => void;
  hideTourBtn?: boolean;
}

const Sidebar: React.FC<SidebarProps> = ({
  onShowProfile,
  onGoHome,
  onShowUnitProfiles,
  onShowNotifications,
  notificationCount = 0,
  onShowBookPage,
  onShowProfessionalBookPage,
  isAdmin,
  isCommander,
  onShowChecklist,
  onStartTour,
  onShowFeedPage,
  hideTourBtn,
}) => {
  return (
    <>
      {/* HEADER BAR */}
      <div id="ofek-header-bar" className="ofek-header-bar">
        {/* Notifications button (left side) */}
        <button
          id="ofek-btn-notifications"
          className="ofek-icon-btn ofek-notifications-btn"
          onClick={onShowNotifications}
          aria-label="התראות"
        >
          <FaBell className="fa-bell" />
          {notificationCount > 0 && (
            <span className="ofek-badge">{notificationCount}</span>
          )}
        </button>

        {/* Center buttons – visible only for soldiers */}
        {!(isAdmin || isCommander) && (
          <div className="ofek-center-buttons">
            <div className="ofek-center-item">
              <button
                id="ofek-btn-checklist"
                className="ofek-icon-btn"
                onClick={onShowChecklist}
                aria-label="מעקב משימות"
              >
                <FaBars className="fa-bars" />
              </button>
              <span id="ofek-btn-checklist-label" className="ofek-center-label">
                מעקב משימות
              </span>
            </div>

            <div className="ofek-center-item">
              <button
                id="ofek-btn-book"
                className="ofek-icon-btn"
                onClick={onShowBookPage}
                aria-label="חוברת מקראות"
              >
                <FaBook className="fa-book" />
              </button>
              <span id="ofek-btn-book-label" className="ofek-center-label">
                מקראות ישראל
              </span>
            </div>

            <div className="ofek-center-item">
              <button
                id="ofek-btn-professional-book"
                className="ofek-icon-btn"
                onClick={onShowProfessionalBookPage}
                aria-label="חוברת מקצועית"
              >
                <FaBriefcase className="fa-briefcase" />
              </button>
              <span
                id="ofek-btn-professional-book-label"
                className="ofek-center-label"
              >
                חוברת מקצועית
              </span>
            </div>
          </div>
        )}
      </div>

      {/* FOOTER BAR */}
      <div className="ofek-footer-bar">
        {/* Onboarding tour button (bottom right) */}
        {!hideTourBtn && onStartTour && (
          <button
            id="ofek-btn-tour-footer"
            className="ofek-footer-btn ofek-tour-footer-btn"
            onClick={onStartTour}
            aria-label="מדריך"
          >
            <FaQuestionCircle />
          </button>
        )}

        {/* Unit feed button (between tour and home) */}
        {onShowFeedPage && (
          <button
            id="ofek-btn-unit-feed"
            className="ofek-footer-btn ofek-unit-feed-btn"
            onClick={onShowFeedPage}
            aria-label="פיד יחידה"
          >
            <FaShareAlt />
          </button>
        )}

        {/* Home button */}
        <button
          id="ofek-btn-home"
          className="ofek-footer-btn ofek-home-btn"
          onClick={onGoHome}
          aria-label="דף הבית"
        >
          <FaHome />
        </button>

        {/* Profile button */}
        <button
          id="ofek-btn-profile"
          className="ofek-footer-btn ofek-profile-btn"
          onClick={onShowProfile}
          aria-label="פרופיל אישי"
        >
          <FaUser />
        </button>

        {/* Unit profiles button (admin/commander only) */}
        {(isAdmin || isCommander) && onShowUnitProfiles && (
          <button
            id="ofek-btn-unit-profiles"
            className="ofek-footer-btn ofek-unit-btn"
            onClick={onShowUnitProfiles}
            aria-label="חיילי היחידה"
          >
            <FaUsers />
          </button>
        )}
      </div>
    </>
  );
};

export default Sidebar;