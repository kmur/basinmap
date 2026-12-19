<?php
// Just enough of WordPress to run the basinmap.org plugin's PHP outside WordPress.
define( 'ABSPATH', __DIR__ );
$GLOBALS['bm_shortcodes'] = array();
$GLOBALS['bm_can_edit']   = false;
function wp_parse_url( $u, $c = -1 ) { return parse_url( $u, $c ); }
function esc_url( $u ) { return htmlspecialchars( (string) $u, ENT_QUOTES ); }
function esc_attr( $s ) { return htmlspecialchars( (string) $s, ENT_QUOTES ); }
function esc_html( $s ) { return htmlspecialchars( (string) $s, ENT_QUOTES ); }
function __( $s, $d = '' ) { return $s; }
function esc_html__( $s, $d = '' ) { return esc_html( $s ); }
function absint( $v ) { return abs( intval( $v ) ); }
function wp_strip_all_tags( $s ) { return trim( strip_tags( $s ) ); }
function current_user_can( $c ) { return $GLOBALS['bm_can_edit']; }
function shortcode_atts( $pairs, $atts, $sc = '' ) {
	$out = array();
	foreach ( $pairs as $k => $v ) { $out[ $k ] = array_key_exists( $k, $atts ) ? $atts[ $k ] : $v; }
	return $out;
}
function add_shortcode( $tag, $fn ) { $GLOBALS['bm_shortcodes'][ $tag ] = $fn; }
function add_action( $hook, $fn ) {}
$GLOBALS['bm_enqueued'] = array();
function wp_enqueue_script( $h ) { $GLOBALS['bm_enqueued'][] = $h; }
function plugins_url( $p, $f ) { return 'https://example.org/wp-content/plugins/basinmap-embed/' . $p; }
require __DIR__ . '/../../integrations/wordpress/basinmap-embed/basinmap-embed.php';
$in  = json_decode( stream_get_contents( STDIN ), true );
$out = array();
foreach ( $in as $case ) {
	$GLOBALS['bm_can_edit'] = ! empty( $case['can_edit'] );
	$fn = $case['fn'];
	$out[] = call_user_func_array( $fn, $case['args'] );
}
echo json_encode( $out );
