"use strict";
/**
 * P2P Transport Interface
 *
 * This interface defines the contract for all P2P communication implementations.
 * It provides a unified way to handle peer discovery, connection management,
 * and message exchange across different transport mechanisms (libp2p, mesh, etc.).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransportEvent = void 0;
/**
 * Transport events
 */
var TransportEvent;
(function (TransportEvent) {
    /** Peer discovered */
    TransportEvent["PEER_DISCOVERED"] = "peer:discovered";
    /** Peer connected */
    TransportEvent["PEER_CONNECTED"] = "peer:connected";
    /** Peer disconnected */
    TransportEvent["PEER_DISCONNECTED"] = "peer:disconnected";
    /** Message received */
    TransportEvent["MESSAGE_RECEIVED"] = "message:received";
    /** Message sent */
    TransportEvent["MESSAGE_SENT"] = "message:sent";
    /** Error occurred */
    TransportEvent["ERROR"] = "error";
})(TransportEvent = exports.TransportEvent || (exports.TransportEvent = {}));
