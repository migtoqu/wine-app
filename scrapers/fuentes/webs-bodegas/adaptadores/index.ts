// Registro explícito de adaptadores por sitio (sin autodescubrimiento de ficheros). Uno por dominio.
// Ola D (2026-11-12): webs que pasan la puerta legal y de las que el genérico no saca vinos.
import anecoop from "./anecoopbodegas.com.ts";
import berarte from "./berarte.es.ts";
import bocopa from "./bocopa.com.ts";
import principedeviana from "./principedeviana.com.ts";
import pacolola from "./pacolola.com.ts";
import monjardin from "./monjardin.es.ts";
import marquesdecaceres from "./marquesdecaceres.com.ts";
import ramonbilbao from "./bodegasramonbilbao.com.ts";
import valdemar from "./valdemarfamily.com.ts";
import luzon from "./bodegasluzon.com.ts";
import paniza from "./bodegaspaniza.com.ts";
import bsi from "./bsi.es.ts";
import volver from "./bodegasvolver.com.ts";
import freixenet from "./freixenet.com.ts";
import dominiodelavega from "./dominiodelavega.com.ts";
import bodegasommos from "./bodegasommos.com.ts";
import egurenugarte from "./egurenugarte.com.ts";
import francoespanolas from "./francoespanolas.com.ts";
import { dominioBase } from "../dominio.ts";
import ajv from "./ajv.wine.ts";
import alceno from "./alceno.com.ts";
import alegrevalganon from "./alegrevalganon.com.ts";
import arrocal from "./arrocal.com.ts";
import bodegacigales from "./bodegacigales.es.ts";
import bodegamartinezyebra from "./bodegamartinezyebra.es.ts";
import bodegasLozano from "./bodegas-lozano.com.ts";
import bodegasanmiguelsc from "./bodegasanmiguelsc.es.ts";
import bodegasbastida from "./bodegasbastida.com.ts";
import bodegashidalgolagitana from "./bodegashidalgolagitana.com.ts";
import bodegascampillo from "./bodegascampillo.com.ts";
import bodegasdiezgomez from "./bodegasdiezgomez.com.ts";
import bodegasfaustino from "./bodegasfaustino.com.ts";
import cvne from "./cvne.com.ts";
import bodegasmanzanos from "./bodegasmanzanos.com.ts";
import garciacarrion from "./garciacarrion.com.ts";
import grandesvinos from "./grandesvinos.com.ts";
import grupoolarra from "./grupobodegasolarra.com.ts";
import murviedro from "./murviedro.es.ts";
import ego from "./egobodegas.com.ts";
import castano from "./bodegascastano.com.ts";
import farina from "./bodegasfarina.com.ts";
import felixsolis from "./felixsolisavantis.com.ts";
import bodegasmazuela from "./bodegasmazuela.com.ts";
import bodegasgarciadeolano from "./bodegasgarciadeolano.com.ts";
import dominiodecair from "./dominiodecair.com.ts";
import dominiolubiano from "./dominiolubiano.com.ts";
import luiscanas from "./luiscanas.com.ts";
import milenico from "./milenico.com.ts";
import obac from "./obac.es.ts";
import pagodecirsus from "./pagodecirsus.com.ts";
import ribasdelcua from "./ribasdelcua.com.ts";
import senoriodelibano from "./senoriodelibano.com.ts";
import sierracantabria from "./sierracantabria.com.ts";
import sinforianobodegas from "./sinforianobodegas.com.ts";
import tomaspostigo from "./tomaspostigo.es.ts";
import vinazorzalwines from "./vinazorzalwines.com.ts";
import virtuswine from "./virtuswine.com.ts";
import umesu from "./umesu.wine.ts";
import arzuaganavarro from "./arzuaganavarro.com.ts";
import emiliomoro from "./emiliomoro.com.ts";
import enate from "./enate.es.ts";
import bodegasrodero from "./bodegasrodero.com.ts";
import vizcarra from "./vizcarra.es.ts";
import josepariente from "./josepariente.com.ts";
import marquesdemurrieta from "./marquesdemurrieta.com.ts";
import portell from "./cava-portell.com.ts";
import masblanch from "./masblanchijove.com.ts";
import javiersanz from "./bodegajaviersanz.com.ts";
import mendoza from "./bodegasmendoza.com.ts";
import castelldencus from "./castelldencus.com.ts";
import paresbalta from "./paresbalta.com.ts";
import monteabellon from "./monteabellon.com.ts";
import espelt from "./espeltviticultors.com.ts";
import gomezcruzado from "./gomezcruzado.com.ts";
import ortovins from "./ortovins.com.ts";
import torello from "./torello.com.ts";
import scaladei from "./cellersdescaladei.com.ts";
import clospons from "./clospons.com.ts";
import ottobestue from "./ottobestue.com.ts";
import canrafols from "./canrafols.com.ts";
import castellremei from "./castelldelremei.com.ts";
import tomascusine from "./tomascusine.com.ts";
import osca from "./bodegasosca.com.ts";
import microbio from "./microbiowines.com.ts";
import muga from "./bodegasmuga.com.ts";
import ferretguasch from "./ferretguasch.com.ts";
import torremilanos from "./torremilanos.com.ts";
import menade from "./menade.es.ts";
import reinacastilla from "./reinadecastilla.es.ts";
import ramoncanals from "./ramoncanals.com.ts";
import bertha from "./cavabertha.com.ts";
import barbadillo from "./barbadillo.com.ts";
import avgvstvs from "./avgvstvsforvm.com.ts";
import martinezbujanda from "./familiamartinezbujanda.com.ts";
import vinosiberian from "./vinosiberian.com.ts";
import laus from "./bodegalaus.es.ts";
import perezbarquero from "./perezbarquero.com.ts";
import frontonio from "./bodegasfrontonio.com.ts";
import valdelana from "./bodegasvaldelana.com.ts";
import baigorri from "./bodegasbaigorri.com.ts";
import granbazan from "./bodegasgranbazan.com.ts";
import carchelo from "./carchelo.com.ts";
import castelodemedina from "./castelodemedina.com.ts";
import penafiel from "./bodegaspenafiel.com.ts";
import demuller from "./demuller.es.ts";
import vivesambros from "./vivesambros.com.ts";
import canalsmunne from "./canalsimunne.com.ts";
import olivera from "./olivera.org.ts";
import valsarte from "./valsarte.com.ts";
import closdagon from "./closdagon.com.ts";
import valtravieso from "./valtravieso.com.ts";
import montrubi from "./montrubi.com.ts";
import camposreales from "./bodegascamposreales.com.ts";
import diezsiglos from "./diezsiglos.es.ts";
import covitoro from "./covitoro.com.ts";
import martinezlacuesta from "./martinezlacuesta.com.ts";
import oriolrossell from "./oriolrossell.com.ts";
import lan from "./bodegaslan.com.ts";
import vallobera from "./vallobera.com.ts";
import loliCasado from "./bodegaslolicasado.com.ts";
import chozas from "./chozascarrascal.com.ts";
import serres from "./carlosserres.com.ts";
import taron from "./bodegastaron.com.ts";
import balbas from "./balbas.es.ts";
import piedemonte from "./piedemonte.com.ts";
import sanMartin from "./bodegasanmartin.com.ts";
import vinicolaCarmen from "./vinicoladelcarmen.com.ts";
import masCandi from "./cellermascandi.com.ts";
import realRubio from "./realrubio.es.ts";
import resalte from "./resalte.com.ts";
import sanGregorio from "./bodegasangregorio.com.ts";
import bagordi from "./bagordi.com.ts";
import encima from "./encimawines.com.ts";
import attis from "./attisbyv.es.ts";
import masllunes from "./masllunes.es.ts";
import mascomtal from "./mascomtal.com.ts";
import verum from "./bodegasverum.com.ts";
import perica from "./bodegasperica.com.ts";
import torredelveguer from "./torredelveguer.com.ts";
import type { AdaptadorSitio } from "./tipos.ts";

export const ADAPTADORES: AdaptadorSitio[] = [
  lan, vallobera, loliCasado, chozas, serres, taron, balbas, piedemonte, sanMartin, vinicolaCarmen, masCandi, realRubio, resalte, sanGregorio, bagordi, encima,
  montrubi, camposreales, diezsiglos, covitoro, martinezlacuesta, oriolrossell, attis, masllunes, mascomtal, verum, perica, torredelveguer,
  granbazan, carchelo, castelodemedina, penafiel, demuller, vivesambros, canalsmunne, olivera, valsarte, closdagon, valtravieso,
  barbadillo, avgvstvs, martinezbujanda, vinosiberian, laus, perezbarquero, frontonio, valdelana, baigorri,
  canrafols, castellremei, tomascusine, osca, microbio, muga, ferretguasch, torremilanos, menade, reinacastilla, ramoncanals, bertha,
  paresbalta, monteabellon, espelt, gomezcruzado, ortovins, torello, scaladei, clospons, ottobestue, portell, masblanch, javiersanz, mendoza, castelldencus, arzuaganavarro, emiliomoro, enate, bodegasrodero, vizcarra, josepariente, marquesdemurrieta, garciacarrion, ajv, alceno, anecoop, berarte, bocopa, principedeviana, pacolola, monjardin, marquesdecaceres, ramonbilbao, valdemar, luzon, paniza, bsi, volver, freixenet, ego, castano, farina, dominiodelavega, bodegasommos, egurenugarte, francoespanolas, alegrevalganon, arrocal, bodegacigales, bodegamartinezyebra, bodegasLozano, bodegasanmiguelsc, bodegasbastida, bodegascampillo, bodegashidalgolagitana, bodegasdiezgomez, bodegasfaustino, bodegasmanzanos, bodegasmazuela, bodegasgarciadeolano, cvne, dominiodecair, felixsolis, grandesvinos, grupoolarra, murviedro, dominiolubiano, luiscanas, milenico, obac, pagodecirsus, ribasdelcua, senoriodelibano, sierracantabria, sinforianobodegas, tomaspostigo, umesu, vinazorzalwines, virtuswine,
];

const porDominio = new Map(ADAPTADORES.flatMap((a) => a.dominios.map((d) => [d, a] as const)));

/** Adaptador del dominio (o de su dominio registrable: «tienda.x.es» → «x.es»). */
export function adaptadorPara(dominio: string): AdaptadorSitio | null {
  const d = dominio.toLowerCase().replace(/^www\d*\./, "");
  return porDominio.get(d) ?? porDominio.get(dominioBase(d)) ?? null;
}
